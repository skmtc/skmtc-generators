// Calls the SDK of the wire document against a fake server, and checks the
// text of each value in the path, the query, the headers and the body.

package api

import (
	"context"
	"encoding/json"
	"io"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
	"time"
)

// A request, as the fake server got it.
type recorded struct {
	Method string
	URI    string
	Header http.Header
	Body   string
	Count  int
}

// newTestClient returns a client of a server that answers each request
// with the status and the body, and the last request that the server got.
func newTestClient(t *testing.T, status int, body string, opts ...ClientOption) (*Client, *recorded) {
	t.Helper()

	last := &recorded{}

	server := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		data, _ := io.ReadAll(r.Body)

		*last = recorded{Method: r.Method, URI: r.URL.RequestURI(), Header: r.Header, Body: string(data), Count: last.Count + 1}

		w.WriteHeader(status)
		_, _ = io.WriteString(w, body)
	}))

	t.Cleanup(server.Close)

	client, err := NewClient(server.URL+"/v1", opts...)
	if err != nil {
		t.Fatal(err)
	}

	return client, last
}

var ctx = context.Background()

func TestAPathParameterCannotLeaveItsPath(t *testing.T) {
	client, last := newTestClient(t, 204, ``)

	// A server can read each of these as another path than /things/{id}.
	for _, id := range []string{"", ".", ".."} {
		if _, err := client.Things.DeleteAPIThingsID(ctx, id); err == nil {
			t.Errorf("the id %q gave no error", id)
		}
	}

	if last.Count != 0 {
		t.Errorf("the server got %d requests", last.Count)
	}

	if _, err := client.Things.DeleteAPIThingsID(ctx, "a/b?c"); err != nil {
		t.Fatal(err)
	}

	if last.URI != "/v1/things/a%2Fb%3Fc" {
		t.Errorf("got %v", last.URI)
	}
}

func TestEachValueHasItsWireTextInThePathTheQueryAndTheHeaders(t *testing.T) {
	client, last := newTestClient(t, 200, `"2024-05-01T10:00:00Z"`)

	at := time.Date(2024, 5, 1, 10, 0, 0, 0, time.UTC)

	result, _, err := client.Things.GetAPIEventsAtIdsRef(ctx, at, []string{"a", "b"}, json.RawMessage(`12`), &GetAPIEventsAtIdsRefOptions{
		Since:   &at,
		Created: json.RawMessage(`"x y"`),
		Tags:    []string{"red", "blue"},
		XSince:  &at,
	})
	if err != nil {
		t.Fatal(err)
	}

	// A time is RFC 3339, an array in a path has commas, and a union is its
	// JSON with no quotes. An array in the query is one parameter for each
	// item.
	want := "/v1/events/2024-05-01T10:00:00Z/a%2Cb/12?created=x+y&since=2024-05-01T10%3A00%3A00Z&tags=red&tags=blue"
	if last.URI != want {
		t.Errorf("got  %v\nwant %v", last.URI, want)
	}

	if got := last.Header.Get("X-Since"); got != "2024-05-01T10:00:00Z" {
		t.Errorf("got the header %q", got)
	}

	// A header that the caller did not set is not sent.
	if _, ok := last.Header["X-Name"]; ok {
		t.Errorf("got the header X-Name: %v", last.Header["X-Name"])
	}

	if result == nil || !result.Equal(at) {
		t.Errorf("got %v", result)
	}
}

func TestAnOptionThatIsNotSetIsNotSent(t *testing.T) {
	client, last := newTestClient(t, 200, `"2024-05-01T10:00:00Z"`)

	at := time.Date(2024, 5, 1, 10, 0, 0, 0, time.UTC)

	_, _, err := client.Things.GetAPIEventsAtIdsRef(ctx, at, []string{"a"}, json.RawMessage(`"r"`), &GetAPIEventsAtIdsRefOptions{XName: Ptr("n")})
	if err != nil {
		t.Fatal(err)
	}

	if strings.Contains(last.URI, "?") {
		t.Errorf("got %v", last.URI)
	}

	// The trap: an absent time is not the year 1.
	if _, ok := last.Header["X-Since"]; ok || last.Header.Get("X-Name") != "n" {
		t.Errorf("got %v", last.Header)
	}
}

func TestABodyOfAnotherJSONTypeNamesItsType(t *testing.T) {
	client, last := newTestClient(t, 204, ``)

	if _, err := client.Things.PatchAPIThingsID(ctx, "7", Thing{}); err != nil {
		t.Fatal(err)
	}

	if got := last.Header.Get("Content-Type"); got != "application/merge-patch+json" {
		t.Errorf("got the content type %q", got)
	}

	// A required date that is nil is sent as null, and not as the year 1.
	if last.Body != `{"deletedAt":null}`+"\n" {
		t.Errorf("sent %q", last.Body)
	}
}

func TestARequiredBodyThatIsANilSliceIsSentAsAnEmptyList(t *testing.T) {
	client, last := newTestClient(t, 204, ``)

	var ids []string

	if _, err := client.Things.CreateAPIBulk(ctx, ids); err != nil {
		t.Fatal(err)
	}

	if last.Body != "[]\n" || last.Header.Get("Content-Type") != "application/json" {
		t.Errorf("sent %q as %q", last.Body, last.Header.Get("Content-Type"))
	}

	// A body that can be absent is left out when it is nil.
	if _, err := client.Things.UpdateAPIBulk(ctx, ids); err != nil {
		t.Fatal(err)
	}

	if last.Body != "" || last.Header.Get("Content-Type") != "" {
		t.Errorf("sent %q as %q", last.Body, last.Header.Get("Content-Type"))
	}
}

func TestWithHeaderSetsAccept(t *testing.T) {
	client, last := newTestClient(t, 204, ``, WithHeader("Accept", "application/vnd.example+json"))

	if _, err := client.Things.DeleteAPIThingsID(ctx, "7"); err != nil {
		t.Fatal(err)
	}

	if got := last.Header.Get("Accept"); got != "application/vnd.example+json" {
		t.Errorf("got the header %q", got)
	}

	other, lastOther := newTestClient(t, 204, ``)

	if _, err := other.Things.DeleteAPIThingsID(ctx, "7"); err != nil {
		t.Fatal(err)
	}

	if got := lastOther.Header.Get("Accept"); got != "application/json" {
		t.Errorf("got the default header %q", got)
	}
}

func TestATagNamedAsAMemberOfTheClientHasItsOwnField(t *testing.T) {
	client, last := newTestClient(t, 200, `{"total": 3}`)

	// Two services return the struct of one response component.
	fromServices, _, err := client.ServicesAPI.GetAPIB(ctx)
	if err != nil {
		t.Fatal(err)
	}

	fromThings, _, err := client.Things.GetAPIA(ctx)
	if err != nil {
		t.Fatal(err)
	}

	if fromServices.Total != 3 || *fromThings != *fromServices || last.URI != "/v1/a" {
		t.Errorf("got %+v %+v %v", fromServices, fromThings, last.URI)
	}
}

func TestAPathParameterNamedAsAPackageDoesNotHideIt(t *testing.T) {
	client, last := newTestClient(t, 200, `12`)

	result, _, err := client.Things.GetAPIConvertJSON(ctx, "x")
	if err != nil {
		t.Fatal(err)
	}

	if string(result) != "12" || last.URI != "/v1/convert/x" {
		t.Errorf("got %s %v", result, last.URI)
	}
}

func TestALargeNumberHasNoExponent(t *testing.T) {
	client, last := newTestClient(t, 204, ``)

	if _, err := client.Things.GetAPINumN(ctx, 1000000, &GetAPINumNOptions{Since: Ptr(1714557600.0)}); err != nil {
		t.Fatal(err)
	}

	// The trap: fmt writes 1000000 as 1e+06.
	if last.URI != "/v1/num/1000000?since=1714557600" {
		t.Errorf("got %v", last.URI)
	}

	if _, err := client.Things.GetAPINumN(ctx, 0.5, nil); err != nil || last.URI != "/v1/num/0.5" {
		t.Errorf("got %v %v", last.URI, err)
	}
}

func TestABodyThatIsNotSentHasNoContentType(t *testing.T) {
	client, last := newTestClient(t, 204, ``)

	if _, err := client.Things.PatchAPIPatches(ctx, nil); err != nil {
		t.Fatal(err)
	}

	if last.Body != "" || last.Header.Get("Content-Type") != "" {
		t.Errorf("sent %q as %q", last.Body, last.Header.Get("Content-Type"))
	}

	if _, err := client.Things.PatchAPIPatches(ctx, &Thing{}); err != nil {
		t.Fatal(err)
	}

	if got := last.Header.Get("Content-Type"); got != "application/merge-patch+json" {
		t.Errorf("got the content type %q", got)
	}
}

func TestARequiredBodyThatIsANilPointerIsSentAsNull(t *testing.T) {
	client, last := newTestClient(t, 204, ``)

	if _, err := client.Things.UpdateAPIPatches(ctx, nil); err != nil {
		t.Fatal(err)
	}

	if last.Body != "null\n" || last.Header.Get("Content-Type") != "application/json" {
		t.Errorf("sent %q as %q", last.Body, last.Header.Get("Content-Type"))
	}
}
