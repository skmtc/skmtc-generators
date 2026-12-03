# frozen_string_literal: true

# The client of the SDK. It is written by hand, and the generator does not
# change it: this code is the same for every OpenAPI document. Copy it into
# the folder of the generated files, and change `module Api` to the name of
# your module. Add retries, logging and other authentication here.
#
# This is the one file that a program loads:
#
#   require "api/client"
#
# Each generated file is loaded on the first read of its constant.

require "faraday"
require "json"
require "uri"

module Api
  # The generated module with one method for each service of the API.
  autoload :Services, ::File.expand_path("services.generated.rb", __dir__)

  # The generated file that names the file of each model, so that a
  # program reads `Api::Models::Pet` with no other `require`. An API with
  # no model has no such file.
  models = ::File.expand_path("models.generated.rb", __dir__)
  require models if ::File.exist?(models)

  # Every error that the SDK raises itself.
  class Error < ::StandardError; end

  # A request that got no response: no connection, a timeout, a failure
  # of TLS. The error of Faraday is its `cause`.
  class APIConnectionError < Error; end

  # A response with a status outside 200 to 299. A status with a class of
  # its own below raises that class.
  class APIError < Error
    # @return [Integer] the status of the response
    attr_reader :status

    # @return [Hash{String => String}] the headers of the response
    attr_reader :headers

    # @return [Object, String, nil] the body of the response: the JSON
    #   value when the body is JSON, and the text when it is not
    attr_reader :body

    # @param status [Integer]
    # @param headers [Hash{String => String}]
    # @param body [Object, String, nil]
    def initialize(status:, headers:, body:)
      @status = status
      @headers = headers
      @body = body

      super("The API responded with the status #{status}")
    end
  end

  # The status 400.
  class BadRequestError < APIError; end

  # The status 401.
  class AuthenticationError < APIError; end

  # The status 403.
  class PermissionDeniedError < APIError; end

  # The status 404.
  class NotFoundError < APIError; end

  # The status 409.
  class ConflictError < APIError; end

  # The status 422.
  class UnprocessableEntityError < APIError; end

  # The status 429.
  class RateLimitError < APIError; end

  # A status from 500 to 599.
  class InternalServerError < APIError; end

  # The client of the API. It has one method for each service:
  #
  #   client = Api::Client.new(base_url: "https://api.example.com", token: token)
  #   client.pets.get_api_pets(limit: 10)
  #
  # A client holds one Faraday connection.
  class Client
    include Services

    # The headers of every request. A header of `headers:` replaces one of these.
    DEFAULT_HEADERS = {
      "Accept" => "application/json"
    }.freeze

    # The class of the error of a status. Any other status from 500 to
    # 599 is an InternalServerError, and any other status is an APIError.
    STATUS_ERRORS = {
      400 => BadRequestError,
      401 => AuthenticationError,
      403 => PermissionDeniedError,
      404 => NotFoundError,
      409 => ConflictError,
      422 => UnprocessableEntityError,
      429 => RateLimitError
    }.freeze

    # @param base_url [String] the URL that each path is added to
    # @param token [String, nil] sent as `Authorization: Bearer <token>`
    # @param headers [Hash{String => String}] sent with each request, such
    #   as an API key
    # @yieldparam faraday [Faraday::Connection] the connection, to add
    #   middleware or to set the adapter
    def initialize(base_url:, token: nil, headers: {})
      @connection = ::Faraday.new(
        url: base_url,
        headers: DEFAULT_HEADERS.merge(headers),
        # An array in the query is one parameter for each item: `tags=a&tags=b`.
        request: { params_encoder: ::Faraday::FlatParamsEncoder }
      ) do |faraday|
        faraday.request :authorization, "Bearer", token unless token.nil?

        yield faraday if block_given?
      end
    end

    # Sends one request, and returns the JSON value of the response.
    #
    # @param method [Symbol] `:get`, `:post`, `:put`, `:patch` or `:delete`
    # @param path [String] the path below the base URL, with no leading slash
    # @param query [Hash{String => Object}] a value that is `nil` is not sent
    # @param headers [Hash{String => Object}] a value that is `nil` is not sent
    # @param body [Object, nil] the JSON value of the body. `nil` sends no body
    # @param content_type [String] the media type of the body
    # @return [Object, nil] the JSON value of the response, or `nil` for a
    #   response with no body
    # @raise [APIError] for a status outside 200 to 299
    # @raise [APIConnectionError] for a request that got no response
    def request(method:, path:, query: {}, headers: {}, body: nil, content_type: "application/json")
      response = send_request(method: method, path: path, query: query, headers: headers, body: body, content_type: content_type)

      raise error_class(response.status).new(status: response.status, headers: response.headers.to_h, body: parse(response.body)) unless response.success?

      parse(response.body)
    end

    private

    # Sends the request with the connection. An error of Faraday is raised
    # as an error of the SDK.
    def send_request(method:, path:, query:, headers:, body:, content_type:)
      @connection.run_request(method, path, nil, nil) do |request|
        request.params.update(query.compact)
        request.headers.update(headers.compact.transform_values { |value| ::Kernel.Array(value).join(",") })

        unless body.nil?
          request.headers["Content-Type"] = content_type
          request.body = ::JSON.generate(body)
        end
      end
    rescue ::Faraday::Error => error
      raise APIConnectionError, error.message
    end

    # The class of the error of a status.
    def error_class(status)
      STATUS_ERRORS.fetch(status) { status >= 500 ? InternalServerError : APIError }
    end

    # The JSON value of a body. A body that is not JSON is its text.
    def parse(body)
      text = body.to_s

      return nil if text.empty?

      ::JSON.parse(text)
    rescue ::JSON::ParserError
      text
    end
  end

  # What each generated service is made from. A service holds the client,
  # and each of its methods sends one request with it.
  class Service
    # @param client [Client]
    def initialize(client)
      @client = client
    end

    private

    # The text of a value in a path. An array is its items with commas
    # between them.
    #
    # A value that is empty, `.` or `..` gives an error, and no request is
    # sent: a server can read such a path as another resource.
    #
    # @param value [Object]
    # @return [String]
    # @raise [ArgumentError]
    def escape(value)
      text = ::Kernel.Array(value).join(",")

      raise ::ArgumentError, "A path parameter cannot be #{text.inspect}" if ["", ".", ".."].include?(text)

      ::URI.encode_uri_component(text)
    end
  end
end
