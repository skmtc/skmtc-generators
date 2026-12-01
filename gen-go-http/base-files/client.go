// The hand-written part of the SDK. The code in this file is the same for
// every API, so Skmtc does not generate it. Copy it into the folder of the
// generated files, and change the package name to the name of that folder.

package api

import (
	"bytes"
	"context"
	"encoding/base64"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"net/http"
	"net/url"
	"reflect"
	"strconv"
	"strings"
	"time"
)

// A Client manages communication with the API.
//
// A Client is safe for concurrent use by multiple goroutines.
type Client struct {
	client    *http.Client
	baseURL   *url.URL
	userAgent string
	header    http.Header

	// One struct for all services, in place of one allocation for each.
	common service

	// Services has one service for each part of the API: client.Pets.
	Services
}

// service is the type that each generated service is declared from.
type service struct {
	client *Client
}

// A ClientOption changes a Client when NewClient makes it.
type ClientOption func(*Client) error

// WithHTTPClient sets the http.Client that sends each request. Use it to set
// a timeout, a transport or a proxy. The default is http.DefaultClient.
func WithHTTPClient(httpClient *http.Client) ClientOption {
	return func(c *Client) error {
		if httpClient == nil {
			return errors.New("the http client is nil")
		}

		c.client = httpClient

		return nil
	}
}

// WithUserAgent sets the User-Agent header of each request.
func WithUserAgent(userAgent string) ClientOption {
	return func(c *Client) error {
		c.userAgent = userAgent

		return nil
	}
}

// WithAuthToken sends the token as a bearer token with each request.
func WithAuthToken(token string) ClientOption {
	return WithHeader("Authorization", "Bearer "+token)
}

// WithHeader sets a header of each request, such as an API key. A value for
// Accept replaces the default, application/json.
//
// The http.Client removes the Authorization header when a redirect leads to
// another host. It does not remove a header of another name.
func WithHeader(name, value string) ClientOption {
	return func(c *Client) error {
		c.header.Set(name, value)

		return nil
	}
}

// NewClient returns a Client that sends each request to baseURL.
func NewClient(baseURL string, opts ...ClientOption) (*Client, error) {
	u, err := url.Parse(strings.TrimSuffix(baseURL, "/") + "/")
	if err != nil {
		return nil, err
	}

	if u.Scheme == "" || u.Host == "" {
		return nil, fmt.Errorf("the base URL %q has no scheme or no host", baseURL)
	}

	c := &Client{client: http.DefaultClient, baseURL: u, header: http.Header{}}

	for _, opt := range opts {
		if err := opt(c); err != nil {
			return nil, err
		}
	}

	c.common.client = c
	c.Services = newServices(&c.common)

	return c, nil
}

// BaseURL returns the URL that each request starts with.
func (c *Client) BaseURL() string {
	return c.baseURL.String()
}

// A RequestOption changes one request before the Client sends it.
type RequestOption func(req *http.Request)

// withContentType sets the Content-Type of a request whose body is JSON of
// another media type, such as application/merge-patch+json. A request with
// no body gets no Content-Type.
func withContentType(contentType string) RequestOption {
	return func(req *http.Request) {
		if req.Body != nil {
			req.Header.Set("Content-Type", contentType)
		}
	}
}

// NewRequest makes a request to the API. urlStr is a path below the base URL
// of the Client, with no leading slash. A body that is not nil is sent as
// JSON.
func (c *Client) NewRequest(ctx context.Context, method, urlStr string, body any, opts ...RequestOption) (*http.Request, error) {
	// The path is added as text, so it cannot change the parts of the base
	// URL before it. expandPath refuses a path parameter that a server
	// could read as another path: "", "." and "..".
	u, err := url.Parse(c.baseURL.String() + urlStr)
	if err != nil {
		return nil, err
	}

	var buf io.Reader

	hasBody := !isNil(body)

	if hasBody {
		encoded := &bytes.Buffer{}

		enc := json.NewEncoder(encoded)
		enc.SetEscapeHTML(false)

		if err := enc.Encode(body); err != nil {
			return nil, err
		}

		buf = encoded
	}

	req, err := http.NewRequestWithContext(ctx, method, u.String(), buf)
	if err != nil {
		return nil, err
	}

	for name, values := range c.header {
		req.Header[name] = append([]string(nil), values...)
	}

	if hasBody {
		req.Header.Set("Content-Type", "application/json")
	}

	if req.Header.Get("Accept") == "" {
		req.Header.Set("Accept", "application/json")
	}

	if c.userAgent != "" {
		req.Header.Set("User-Agent", c.userAgent)
	}

	for _, opt := range opts {
		opt(req)
	}

	return req, nil
}

// Response is the response of the API to one request. It wraps the
// http.Response, whose body Do has read and closed.
type Response struct {
	*http.Response
}

// Do sends a request and returns the response of the API.
//
// A response with a status outside 200 to 299 is an *ErrorResponse. In any
// other response, Do decodes the JSON body into the value that v points to.
// When v is an io.Writer, Do copies the body to it and decodes nothing. When
// v is nil, Do reads no body.
func (c *Client) Do(req *http.Request, v any) (*Response, error) {
	httpResponse, err := c.client.Do(req)
	if err != nil {
		// The context says why the request stopped, when it did.
		if ctxErr := req.Context().Err(); ctxErr != nil {
			return nil, ctxErr
		}

		return nil, err
	}

	defer httpResponse.Body.Close()

	resp := &Response{Response: httpResponse}

	if err := CheckResponse(httpResponse); err != nil {
		return resp, err
	}

	switch v := v.(type) {
	case nil:
		return resp, nil
	case io.Writer:
		_, err = io.Copy(v, httpResponse.Body)

		return resp, err
	default:
		return resp, decode(httpResponse.Body, v)
	}
}

// decode reads a JSON body into v. An empty body leaves v as it is.
func decode(body io.Reader, v any) error {
	data, err := io.ReadAll(body)
	if err != nil {
		return err
	}

	if len(bytes.TrimSpace(data)) == 0 {
		return nil
	}

	return json.Unmarshal(data, v)
}

// An ErrorResponse reports a response with a status outside 200 to 299.
//
// Read it from the error of a method with errors.As:
//
//	var apiErr *ErrorResponse
//	if errors.As(err, &apiErr) && apiErr.Response.StatusCode == http.StatusNotFound {
//	}
type ErrorResponse struct {
	// Response is the HTTP response. Its body is read and closed.
	Response *http.Response

	// Body is the body of the response, as the API sent it.
	Body []byte
}

func (r *ErrorResponse) Error() string {
	return fmt.Sprintf("%v %v: %d %s",
		r.Response.Request.Method, r.Response.Request.URL.Redacted(),
		r.Response.StatusCode, strings.TrimSpace(string(r.Body)))
}

// The longest error body that CheckResponse keeps.
const maxErrorBodySize = 1 << 20

// CheckResponse returns an *ErrorResponse when the status of r is outside
// 200 to 299, and nil when it is not.
func CheckResponse(r *http.Response) error {
	if 200 <= r.StatusCode && r.StatusCode <= 299 {
		return nil
	}

	// A body that cannot be read leaves the part that was read.
	data, _ := io.ReadAll(io.LimitReader(r.Body, maxErrorBodySize))

	return &ErrorResponse{Response: r, Body: data}
}

// wireText returns the text of a value in a path, a query or a header. It
// returns false for a value that is absent: nil, a nil pointer, a nil
// slice or a zero time.
//
// A time is written in the RFC 3339 form, a json.RawMessage as its JSON
// (a JSON string with no quotes), a []byte in base64, and the items of any
// other slice with commas between them.
func wireText(value any) (string, bool) {
	v := reflect.ValueOf(value)

	for v.IsValid() && (v.Kind() == reflect.Pointer || v.Kind() == reflect.Interface) {
		if v.IsNil() {
			return "", false
		}

		v = v.Elem()
	}

	if !v.IsValid() {
		return "", false
	}

	switch x := v.Interface().(type) {
	case time.Time:
		return x.Format(time.RFC3339Nano), !x.IsZero()
	case json.RawMessage:
		var text string
		if json.Unmarshal(x, &text) == nil {
			return text, true
		}

		return string(x), x != nil
	case []byte:
		return base64.StdEncoding.EncodeToString(x), x != nil
	}

	// A number with no exponent: 1000000, and not 1e+06.
	if v.CanFloat() {
		return strconv.FormatFloat(v.Float(), 'f', -1, v.Type().Bits()), true
	}

	if v.Kind() != reflect.Slice {
		return fmt.Sprint(v.Interface()), true
	}

	return strings.Join(wireItems(v), ","), !v.IsNil()
}

// wireItems returns the text of each item of a slice that is not absent.
func wireItems(v reflect.Value) []string {
	items := []string{}

	for i := range v.Len() {
		if text, ok := wireText(v.Index(i).Interface()); ok {
			items = append(items, text)
		}
	}

	return items
}

// expandPath puts each value into the path format, escaped as one part of
// a path. It returns an error for a value that is absent, and for "." and
// "..": a server can read those as another path than the one of the method.
func expandPath(format string, values ...any) (string, error) {
	parts := make([]any, len(values))

	for i, value := range values {
		text, ok := wireText(value)
		if !ok || text == "" || text == "." || text == ".." {
			return "", fmt.Errorf("path parameter %d of %q is %q, which cannot be a part of a path", i+1, format, text)
		}

		parts[i] = url.PathEscape(text)
	}

	return fmt.Sprintf(format, parts...), nil
}

// addOptions adds the fields of opts that have a "url" tag to s as query
// parameters. opts is a pointer to a struct, or nil. A field that is absent
// is left out, and a slice is one parameter for each item.
func addOptions(s string, opts any) (string, error) {
	v := reflect.ValueOf(opts)
	if v.Kind() != reflect.Pointer || v.IsNil() || v.Elem().Kind() != reflect.Struct {
		return s, nil
	}

	fields := v.Elem()
	values := url.Values{}

	for i := range fields.NumField() {
		tag := fields.Type().Field(i).Tag.Get("url")
		if tag == "" || tag == "-" {
			continue
		}

		name, _, _ := strings.Cut(tag, ",")

		for _, text := range queryTexts(fields.Field(i)) {
			values.Add(name, text)
		}
	}

	if len(values) == 0 {
		return s, nil
	}

	return s + "?" + values.Encode(), nil
}

// queryTexts returns the values of one query parameter: one for each item
// of a slice, one for any other value, and none for a value that is absent.
func queryTexts(field reflect.Value) []string {
	v := reflect.Indirect(field)

	// A slice of bytes is one value: a json.RawMessage, or base64 text.
	if v.IsValid() && v.Kind() == reflect.Slice && v.Type().Elem().Kind() != reflect.Uint8 {
		return wireItems(v)
	}

	if text, ok := wireText(field.Interface()); ok {
		return []string{text}
	}

	return nil
}

// setHeader sets a header of the request to value. A value that is absent
// sets nothing.
func setHeader(req *http.Request, name string, value any) {
	if text, ok := wireText(value); ok {
		req.Header.Set(name, text)
	}
}

// requiredBody returns a body that NewRequest always sends: a nil slice as
// an empty slice, which is [] in JSON, a nil map as an empty map, and a nil
// pointer or a nil json.RawMessage as null.
func requiredBody(body any) any {
	v := reflect.ValueOf(body)

	if raw, ok := body.(json.RawMessage); ok && raw == nil {
		return json.RawMessage("null")
	}

	switch {
	case v.Kind() == reflect.Pointer && v.IsNil():
		return json.RawMessage("null")
	case v.Kind() == reflect.Slice && v.IsNil():
		return reflect.MakeSlice(v.Type(), 0, 0).Interface()
	case v.Kind() == reflect.Map && v.IsNil():
		return reflect.MakeMap(v.Type()).Interface()
	default:
		return body
	}
}

// Ptr returns a pointer to v. Use it for a field or an option that can be
// absent: Limit: Ptr(int64(10)).
func Ptr[T any](v T) *T {
	return &v
}

// isNil reports whether v is nil, or a nil pointer, slice or map in an
// interface. A nil pointer in an interface is not equal to nil.
func isNil(v any) bool {
	if v == nil {
		return true
	}

	switch value := reflect.ValueOf(v); value.Kind() {
	case reflect.Pointer, reflect.Slice, reflect.Map, reflect.Interface:
		return value.IsNil()
	default:
		return false
	}
}
