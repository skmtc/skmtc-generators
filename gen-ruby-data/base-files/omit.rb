# frozen_string_literal: true

# This file is written by hand, and the generator does not change it: this
# code is the same for every OpenAPI document. Copy it into the folder of
# the generated files, and change `module Api` to the name of your module.
#
# A generated model loads this file on the first read of `OMIT`.

module Api
  # The default of a member that can be absent and can be `null`. `as_json`
  # leaves out a member that holds it, and writes `nil` as `null`:
  #
  #   Models::Pet.new(name: "Rex").as_json            # no "note" key
  #   Models::Pet.new(name: "Rex", note: nil).as_json # "note" => nil
  #
  # Compare with `equal?`: no other value is this object. `inspect` gives
  # "OMIT", so a model that holds it is clear in a console.
  OMIT = ::Object.new
  def OMIT.inspect = "OMIT"
  OMIT.freeze
end
