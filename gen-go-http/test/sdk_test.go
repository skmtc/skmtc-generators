// Calls the generated pet store SDK against a fake server, and checks
// each request that it sends and each value that it returns.

package api

import (
	"context"
	"encoding/json"
	"errors"
	"io"
	"net/http"
	"net/http/httptest"
	"testing"
)

// A request, as the fake server got it.
type recorded struct {
	Method string
	URI    string
	Header http.Header
	Body   string
}

// newTestClient returns a client of a server that answers each request
// with the status and the body, and the last request that the server got.
func newTestClient(t *testing.T, status int, body string, opts ...ClientOption) (*Client, *recorded) {
	t.Helper()

	last := &recorded{}

	server := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		data, _ := io.ReadAll(r.Body)

		*last = recorded{Method: r.Method, URI: r.URL.RequestURI(), Header: r.Header, Body: string(data)}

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

func TestListSendsTheQueryAndTheHeader(t *testing.T) {
	client, last := newTestClient(t, 200, `[{"id": 1, "name": "Rex", "status": "sold"}]`)

	pets, resp, err := client.Pets.GetAPIPets(context.Background(), &GetAPIPetsOptions{
		Limit:      Ptr(int64(0)),
		Status:     Ptr(PetStatusSold),
		XRequestID: Ptr("abc"),
	})
	if err != nil {
		t.Fatal(err)
	}

	// A limit of 0 is a value, and is sent.
	if last.Method != "GET" || last.URI != "/v1/pets?limit=0&status=sold" {
		t.Errorf("got %v %v", last.Method, last.URI)
	}

	if got := last.Header.Get("X-Request-Id"); got != "abc" {
		t.Errorf("got the header %q", got)
	}

	if resp.StatusCode != 200 || len(pets) != 1 || pets[0].Name != "Rex" || *pets[0].Status != PetStatusSold {
		t.Errorf("got %v %+v", resp.StatusCode, pets)
	}

	// A field that the response does not have is absent, not a zero value.
	if pets[0].OwnerName != nil || !pets[0].BornAt.IsZero() {
		t.Errorf("got %+v", pets[0])
	}
}

func TestListWithNoOptionsSendsNoQuery(t *testing.T) {
	client, last := newTestClient(t, 200, `[]`)

	if _, _, err := client.Pets.GetAPIPets(context.Background(), nil); err != nil {
		t.Fatal(err)
	}

	if last.URI != "/v1/pets" || last.Header.Get("X-Request-Id") != "" {
		t.Errorf("got %v %v", last.URI, last.Header)
	}
}

func TestGetPutsThePathParameterInThePath(t *testing.T) {
	client, last := newTestClient(t, 200, `{"id": 7, "name": "Rex", "bornAt": "2024-05-01T10:00:00Z"}`)

	pet, _, err := client.Pets.GetAPIPetsPetID(context.Background(), 7)
	if err != nil {
		t.Fatal(err)
	}

	if last.URI != "/v1/pets/7" {
		t.Errorf("got %v", last.URI)
	}

	if pet.ID != 7 || pet.BornAt.Year() != 2024 {
		t.Errorf("got %+v", pet)
	}
}

func TestCreateSendsTheBodyAsJSON(t *testing.T) {
	client, last := newTestClient(t, 201, `{"id": 8, "name": "Tom"}`, WithAuthToken("secret"), WithUserAgent("test/1"))

	pet, _, err := client.Pets.CreateAPIPets(context.Background(), NewPet{Name: "Tom", OwnerName: Ptr("")})
	if err != nil {
		t.Fatal(err)
	}

	var sent map[string]any
	if err := json.Unmarshal([]byte(last.Body), &sent); err != nil {
		t.Fatal(err)
	}

	// An absent field is left out. An empty string is a value, and is sent.
	if _, ok := sent["status"]; ok || sent["name"] != "Tom" || sent["ownerName"] != "" {
		t.Errorf("sent %v", last.Body)
	}

	if last.Header.Get("Content-Type") != "application/json" ||
		last.Header.Get("Authorization") != "Bearer secret" ||
		last.Header.Get("User-Agent") != "test/1" {
		t.Errorf("got %v", last.Header)
	}

	if pet.ID != 8 {
		t.Errorf("got %+v", pet)
	}
}

func TestDeleteReadsNoBody(t *testing.T) {
	client, last := newTestClient(t, 204, ``)

	resp, err := client.Pets.DeleteAPIPetsPetID(context.Background(), 7)
	if err != nil {
		t.Fatal(err)
	}

	if last.Method != "DELETE" || last.URI != "/v1/pets/7" || resp.StatusCode != 204 {
		t.Errorf("got %v %v %v", last.Method, last.URI, resp.StatusCode)
	}

	if last.Header.Get("Content-Type") != "" {
		t.Errorf("a request with no body has the content type %q", last.Header.Get("Content-Type"))
	}
}

func TestAnInlineResponseIsAStruct(t *testing.T) {
	client, _ := newTestClient(t, 200, `{"total": 3, "byStatus": {"sold": 2}}`)

	inventory, _, err := client.Store.GetAPIStoreInventory(context.Background())
	if err != nil {
		t.Fatal(err)
	}

	if inventory.Total != 3 || inventory.ByStatus["sold"] != 2 {
		t.Errorf("got %+v", inventory)
	}
}

func TestAStatusOutside2xxIsAnErrorResponse(t *testing.T) {
	client, _ := newTestClient(t, 404, `{"message": "no such pet"}`)

	pet, resp, err := client.Pets.GetAPIPetsPetID(context.Background(), 7)

	var apiErr *ErrorResponse
	if !errors.As(err, &apiErr) {
		t.Fatalf("got the error %v", err)
	}

	if apiErr.Response.StatusCode != 404 || string(apiErr.Body) != `{"message": "no such pet"}` {
		t.Errorf("got %v %s", apiErr.Response.StatusCode, apiErr.Body)
	}

	// The response is there beside the error, and the value is not.
	if pet != nil || resp == nil || resp.StatusCode != 404 {
		t.Errorf("got %+v %+v", pet, resp)
	}
}

func TestACanceledContextStopsTheRequest(t *testing.T) {
	client, _ := newTestClient(t, 200, `[]`)

	ctx, cancel := context.WithCancel(context.Background())
	cancel()

	if _, _, err := client.Pets.GetAPIPets(ctx, nil); !errors.Is(err, context.Canceled) {
		t.Errorf("got the error %v", err)
	}
}

func TestNewClientRefusesABaseURLWithNoHost(t *testing.T) {
	if _, err := NewClient("/v1"); err == nil {
		t.Error("got no error")
	}
}
