-module(api_client).
-moduledoc """
The HTTP client that each generated function sends its request with, on
`httpc` of the `inets` application.

Start `inets` before the first request, and `ssl` for an `https` URL: list
both in the `applications` of your `.app.src` file.
""".

-export([new/1, new/2, request/2, request/3]).
-export_type([client/0, options/0, request/0, value/0, error/0]).

-doc "A client: the base URL of the API, and what each request is sent with.".
-type client() :: #{
    base_url := binary(),
    headers := [{binary(), binary()}],
    http_options := [term()]
}.

-doc """
The options of `new/2`.

- `headers`: sent with each request, such as `{<<"authorization">>, <<"Bearer …">>}`.
- `http_options`: the `HttpOptions` of `httpc:request/4`, such as `{timeout, 5000}`.
""".
-type options() :: #{
    headers => [{binary(), binary()}],
    http_options => [term()]
}.

-doc """
The value of a parameter. `undefined` is a parameter that is absent. A map
is not a value: a parameter that is an object stops the call with the error
`{unsupported_parameter, Value}`.
""".
-type value() :: binary() | atom() | number() | [value()].

-doc "A request, as a generated function writes it.".
-type request() :: #{
    method := get | post | put | patch | delete,
    path := binary(),
    path_params := [{binary(), value()}],
    query := [{binary(), value()}],
    headers := [{binary(), value()}],
    body := none | {binary(), json:encode_value()}
}.

-doc """
Why a request gave no value.

- `http_error`: the server answered with a status that is not 2xx. `Body`
  is the JSON of the answer when it is JSON, and the bytes when it is not.
- `transport_error`: no answer came, with the reason that `httpc` gives.
- `invalid_json`: the body of the answer is not JSON.
- `invalid_response`: the body of the answer is JSON, and it does not have
  the shape that the document gives it.
""".
-type error() ::
    {http_error, Status :: 100..599, Body :: json:decode_value() | binary()}
    | {transport_error, Reason :: term()}
    | {invalid_json, Body :: binary()}
    | {invalid_response, Body :: binary()}.

-doc "A client for the API at `BaseUrl`.".
-spec new(binary()) -> client().
new(BaseUrl) ->
    new(BaseUrl, #{}).

-doc "A client for the API at `BaseUrl`, with headers and `httpc` options of your own.".
-spec new(binary(), options()) -> client().
new(BaseUrl, Options) ->
    #{
        base_url => string:trim(BaseUrl, trailing, "/"),
        headers => maps:get(headers, Options, []),
        http_options => maps:get(http_options, Options, [])
    }.

-doc "Sends a request whose answer has no body to read.".
-spec request(client(), request()) -> ok | {error, error()}.
request(Client, Request) ->
    case send(Client, Request) of
        {ok, _Body} ->
            ok;
        {error, Reason} ->
            {error, Reason}
    end.

-doc """
Sends a request, and reads the JSON of its answer. `Decode` makes the value
from what `json:decode/1` gives.
""".
-spec request(client(), request(), fun((json:decode_value()) -> Value)) ->
    {ok, Value} | {error, error()}.
request(Client, Request, Decode) ->
    case send(Client, Request) of
        {ok, Body} ->
            decode(Body, Decode);
        {error, Reason} ->
            {error, Reason}
    end.

decode(Body, Decode) ->
    try json:decode(Body) of
        Json ->
            read(Json, Body, Decode)
    catch
        error:_ ->
            {error, {invalid_json, Body}}
    end.

%% `Decode` fails for JSON that does not have the shape of its schema.
read(Json, Body, Decode) ->
    try
        {ok, Decode(Json)}
    catch
        error:_ ->
            {error, {invalid_response, Body}}
    end.

-spec send(client(), request()) -> {ok, binary()} | {error, error()}.
send(Client, #{method := Method, body := Body} = Request) ->
    #{http_options := HttpOptions} = Client,
    Url = binary_to_list(url(Client, Request)),
    Headers = headers(Client, Request),
    case httpc:request(Method, http_request(Url, Headers, Body), HttpOptions, [{body_format, binary}]) of
        {ok, {{_, Status, _}, _, ResponseBody}} when Status >= 200, Status < 300 ->
            {ok, ResponseBody};
        {ok, {{_, Status, _}, _, ResponseBody}} ->
            {error, {http_error, Status, error_body(ResponseBody)}};
        {error, Reason} ->
            {error, {transport_error, Reason}}
    end.

%% The body of an error: its JSON, or its bytes when it is not JSON.
error_body(Body) ->
    try
        json:decode(Body)
    catch
        error:_ ->
            Body
    end.

http_request(Url, Headers, none) ->
    {Url, Headers};
http_request(Url, Headers, {ContentType, Value}) ->
    {Url, Headers, binary_to_list(ContentType), iolist_to_binary(json:encode(Value))}.

%% The base URL, the path with each `{name}` replaced, and the query.
url(#{base_url := BaseUrl}, #{path := Path, path_params := PathParams, query := Query}) ->
    iolist_to_binary([BaseUrl, lists:foldl(fun expand/2, Path, PathParams), query_string(Query)]).

%% A path has no place for a parameter that is absent, so that is an error of the caller.
expand({Name, undefined}, _Path) ->
    error({missing_path_parameter, Name});
expand({Name, Value}, Path) ->
    binary:replace(Path, <<"{", Name/binary, "}">>, uri_string:quote(text(Value)), [global]).

%% An array is sent as one `name=value` for each item.
query_string(Query) ->
    Pairs = [{Name, text(Item)} || {Name, Value} <- Query, Value =/= undefined, Item <- lists:flatten([Value])],
    case Pairs of
        [] ->
            <<>>;
        _ ->
            [<<"?">>, uri_string:compose_query(Pairs)]
    end.

headers(#{headers := ClientHeaders}, #{headers := Headers}) ->
    Sent = ClientHeaders ++ [{Name, text(Value)} || {Name, Value} <- Headers, Value =/= undefined],
    [{binary_to_list(Name), binary_to_list(Value)} || {Name, Value} <- Sent].

%% The text of a value. An array is its items with a comma between them.
-spec text(value()) -> binary().
text(Value) when is_binary(Value) ->
    Value;
text(Value) when is_atom(Value) ->
    atom_to_binary(Value);
text(Value) when is_integer(Value) ->
    integer_to_binary(Value);
text(Value) when is_float(Value) ->
    float_to_binary(Value, [short]);
text(Values) when is_list(Values) ->
    iolist_to_binary(lists:join(<<",">>, [text(Value) || Value <- Values]));
text(Value) when is_map(Value) ->
    error({unsupported_parameter, Value}).
