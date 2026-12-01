// The hand-written part of the SDK. The code in this file is the same for
// every API, so Skmtc does not generate it. Copy it into the folder of the
// generated files, and change the package name to the name of that folder.

package api

import (
	"bytes"
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"net/http"
	"net/url"
	"reflect"
	"strings"

	"github.com/google/go-querystring/query"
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

// WithHeader sets a header of each request, such as an API key.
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

// NewRequest makes a request to the API. urlStr is a path below the base URL
// of the Client, with no leading slash. A body that is not nil is sent as
// JSON.
func (c *Client) NewRequest(ctx context.Context, method, urlStr string, body any, opts ...RequestOption) (*http.Request, error) {
	// The path is added as text: a path parameter such as ".." stays one
	// part of the path, and cannot change the parts before it.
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

	req.Header.Set("Accept", "application/json")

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

// addOptions adds the fields of opts that have a "url" tag to s as query
// parameters. opts is a pointer to a struct, or nil.
func addOptions(s string, opts any) (string, error) {
	if isNil(opts) {
		return s, nil
	}

	values, err := query.Values(opts)
	if err != nil {
		return s, err
	}

	if len(values) == 0 {
		return s, nil
	}

	return s + "?" + values.Encode(), nil
}

// setHeader sets a header of the request to value. A nil value sets nothing.
// The items of a slice are joined with commas.
func setHeader(req *http.Request, name string, value any) {
	if isNil(value) {
		return
	}

	v := reflect.Indirect(reflect.ValueOf(value))

	if v.Kind() != reflect.Slice {
		req.Header.Set(name, fmt.Sprint(v.Interface()))

		return
	}

	items := make([]string, v.Len())

	for i := range items {
		items[i] = fmt.Sprint(v.Index(i).Interface())
	}

	req.Header.Set(name, strings.Join(items, ","))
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
