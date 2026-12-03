%% A server for one request, for the tests of the generated SDK. It is
%% hand-written, and `test/typecheck.test.ts` compiles it beside the output.
-module(fake_server).

-export([call/3]).

-type received() :: #{
    method := binary(),
    path := binary(),
    headers := #{binary() => binary()},
    body := binary()
}.

%% Starts a server that gives one answer, calls `Fun` with a client for
%% it, and returns what `Fun` gave with the request that the server got.
-spec call(100..599, binary(), fun((api_client:client()) -> Result)) -> {Result, received()}.
call(Status, ResponseBody, Fun) ->
    {ok, Listen} = gen_tcp:listen(0, [binary, {packet, http_bin}, {active, false}]),
    {ok, Port} = inet:port(Listen),
    Parent = self(),
    spawn_link(fun() -> Parent ! {received, serve(Listen, Status, ResponseBody)} end),
    BaseUrl = <<"http://localhost:", (integer_to_binary(Port))/binary, "/api/">>,
    Result = Fun(api_client:new(BaseUrl, #{headers => [{<<"authorization">>, <<"Bearer t">>}]})),
    receive
        {received, Received} ->
            {Result, Received}
    after 5000 ->
        error(no_request)
    end.

serve(Listen, Status, ResponseBody) ->
    {ok, Socket} = gen_tcp:accept(Listen, 5000),
    {ok, {http_request, Method, {abs_path, Path}, _}} = gen_tcp:recv(Socket, 0),
    Headers = headers(Socket, #{}),
    ok = inet:setopts(Socket, [{packet, raw}]),
    Body = body(Socket, binary_to_integer(maps:get(<<"content-length">>, Headers, <<"0">>))),
    ok = gen_tcp:send(Socket, [
        <<"HTTP/1.1 ">>, integer_to_binary(Status), <<" Status\r\n">>,
        <<"content-type: application/json\r\n">>,
        <<"content-length: ">>, integer_to_binary(byte_size(ResponseBody)), <<"\r\n">>,
        <<"connection: close\r\n\r\n">>,
        ResponseBody
    ]),
    ok = gen_tcp:close(Socket),
    ok = gen_tcp:close(Listen),
    #{method => name(Method), path => Path, headers => Headers, body => Body}.

headers(Socket, Headers) ->
    case gen_tcp:recv(Socket, 0) of
        {ok, {http_header, _, Name, _, Value}} ->
            headers(Socket, Headers#{string:lowercase(name(Name)) => Value});
        {ok, http_eoh} ->
            Headers
    end.

body(_Socket, 0) ->
    <<>>;
body(Socket, Length) ->
    {ok, Body} = gen_tcp:recv(Socket, Length),
    Body.

%% The parser gives a name that it knows as an atom.
name(Name) when is_atom(Name) ->
    atom_to_binary(Name);
name(Name) ->
    Name.
