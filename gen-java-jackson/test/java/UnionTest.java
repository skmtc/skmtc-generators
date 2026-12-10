package orders;

import com.fasterxml.jackson.databind.ObjectMapper;

/** Reads and writes a record that is a member of two sealed unions, `Shape` and `Round`. */
public final class UnionTest {
  private UnionTest() {}

  public static void main(String[] args) throws Exception {
    ObjectMapper mapper = new ObjectMapper();
    String circle = "{\"type\":\"circle\"}";

    check(new Circle(), mapper.readValue(circle, Shape.class));
    check(new Circle(), mapper.readValue(circle, Round.class));
    check(new Circle(), mapper.readValue(circle, Circle.class));
    check(circle, mapper.writeValueAsString(new Circle()));
    check(circle, mapper.writerFor(Shape.class).writeValueAsString(new Circle()));
    check(circle, mapper.writerFor(Round.class).writeValueAsString(new Circle()));

    // Each union has its own record for a value that it does not know.
    check(new Shape.Unknown(), mapper.readValue("{\"type\":\"star\"}", Shape.class));
    check(new Round.Unknown(), mapper.readValue("{\"type\":\"star\"}", Round.class));
  }

  private static void check(Object expected, Object actual) {
    if (!expected.equals(actual)) {
      throw new AssertionError("expected " + expected + ", got " + actual);
    }
  }
}
