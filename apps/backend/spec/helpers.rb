# frozen_string_literal: true

module Helpers
  # Helper method to parse a response
  #
  # @return [Hash, Array<Hash>]
  def json
    body = JSON.parse(response.body)
    return body.with_indifferent_access unless body.is_a?(Array)

    body.map { |row| row.is_a?(Hash) ? row.with_indifferent_access : row }
  end

  # Builds a Bearer JWT for the given user (defaults to the `user` let).
  def auth_headers(target = user)
    token, = Warden::JWTAuth::UserEncoder.new.call(target, :user, nil)
    { 'Authorization' => "Bearer #{token}" }
  end
end
