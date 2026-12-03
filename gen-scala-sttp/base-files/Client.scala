// Hand-written: the client that the generated services call. It is yours.
// Change the `package` line to the package of the generated files, and
// change the rest as your API needs.

package api

import io.circe.{Decoder, Encoder, Json}
import io.circe.parser.decode
import io.circe.syntax.*
import scala.util.matching.Regex
import sttp.client4.*
import sttp.model.{Header, Method, StatusCode, Uri}

/** The client of the API. It has one service for each tag of the document: `client.pets`.
  *
  * A method of a service gives a request, and sends nothing. Send the request with the sttp
  * backend of your choice:
  *
  * {{{
  * val client = Client(uri"https://api.example.com/v1", List(Header.authorization("Bearer", token)))
  * val backend = DefaultSyncBackend()
  *
  * client.pets.getApiPetsPetId(7).send(backend).body // Either[ApiError, Pet]
  * }}}
  *
  * @param baseUri
  *   the address that each path of the document is below
  * @param headers
  *   the headers of every request: the place for a token
  */
final class Client(val baseUri: Uri, val headers: Seq[Header] = Nil) extends Services:

  /** The start of a request: its method, and its path as the document writes it. */
  def request(method: Method, path: String): ApiRequest =
    ApiRequest(method, baseUri, path, headers = headers)

/** Why a call gave no value. */
enum ApiError(message: String) extends Exception(message):

  /** The server answered with a status that is not a success. */
  case Status(code: StatusCode, body: String) extends ApiError(s"The server answered with the status $code")

  /** The server answered with a success, and its body is not the JSON that the document describes. */
  case Decoding(body: String, error: io.circe.Error) extends ApiError(error.getMessage)

/** A request of one operation, before it is an sttp request. Each method gives a new request.
  *
  * A parameter is any value that circe encodes. It is written as its JSON value with no quotes:
  * `7`, `true`, `sold`, `2026-01-02T03:04:05Z`. A parameter that is `None` is left out.
  */
final case class ApiRequest(
  method: Method,
  baseUri: Uri,
  template: String,
  pathValues: Map[String, String] = Map.empty,
  queryValues: Seq[(String, String)] = Nil,
  headers: Seq[Header] = Nil,
  content: Option[ApiRequest.Content] = None
):

  /** The value of a `{name}` part of the path. A list is written with commas. */
  def path[A: Encoder](name: String, value: A): ApiRequest =
    val text = ApiRequest.texts(value.asJson).mkString(",")

    // A server reads these as another path.
    require(text.nonEmpty && text != "." && text != "..", s"The path parameter '$name' cannot be '$text'")

    copy(pathValues = pathValues + (name -> text))

  /** A query parameter. Each item of a list is a parameter of its own. */
  def query[A: Encoder](name: String, value: A): ApiRequest =
    copy(queryValues = queryValues ++ ApiRequest.texts(value.asJson).map(name -> _))

  /** A header. A list is written with commas. */
  def header[A: Encoder](name: String, value: A): ApiRequest =
    ApiRequest.texts(value.asJson) match
      case Nil   => this
      case texts => copy(headers = headers :+ Header(name, texts.mkString(",")))

  /** The JSON body. */
  def body[A: Encoder](value: A, contentType: String): ApiRequest =
    copy(content = Some(ApiRequest.Content(value.asJson.noSpaces, contentType)))

  /** A JSON body that can be absent: `None` sends no body. */
  def body[A: Encoder](value: Option[A], contentType: String): ApiRequest =
    value.fold(this)(body(_, contentType))

  /** The address of the request: the path below the base address, then the query. */
  def uri: Uri =
    val segments = template
      .stripPrefix("/")
      .split("/", -1)
      .map(ApiRequest.placeholder.replaceAllIn(_, found => Regex.quoteReplacement(pathValues(found.group(1)))))

    baseUri.addPath(segments.toSeq).addParams(queryValues*)

  /** The request, with a response that is read as JSON. */
  def as[A: Decoder]: Request[Either[ApiError, A]] =
    send(body => decode[A](body).left.map(ApiError.Decoding(body, _)))

  /** The request, with a response that has no body. */
  def asUnit: Request[Either[ApiError, Unit]] =
    send(_ => Right(()))

  private def send[A](read: String => Either[ApiError, A]): Request[Either[ApiError, A]] =
    val request = basicRequest
      .method(method, uri)
      .headers(headers*)
      .response(
        asStringAlways.mapWithMetadata: (body, metadata) =>
          if metadata.isSuccess then read(body) else Left(ApiError.Status(metadata.code, body))
      )

    content.fold(request)(content => request.body(content.text).contentType(content.contentType))

object ApiRequest:

  /** The text of a JSON body, and its media type. */
  final case class Content(text: String, contentType: String)

  private val placeholder: Regex = """\{([^}]*)\}""".r

  /** The texts of a parameter: none for `null`, one for each item of a list. A number has no
    * exponent.
    */
  private def texts(json: Json): List[String] =
    json.fold(
      Nil,
      boolean => List(boolean.toString),
      number => List(number.toBigDecimal.fold(number.toString)(_.bigDecimal.toPlainString)),
      string => List(string),
      items => items.toList.flatMap(texts),
      fields => List(Json.fromJsonObject(fields).noSpaces)
    )
