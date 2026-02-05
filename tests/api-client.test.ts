// tests/api-client.test.ts

import { ApiClient, ApiError } from "../src/services/api-client.js";

describe("ApiClient", () => {
  let client: ApiClient;

  beforeEach(() => {
    client = new ApiClient();
  });

  describe("constructor", () => {
    test("creates client without api key", () => {
      const client = new ApiClient();
      expect(client).toBeDefined();
    });

    test("creates client with api key", () => {
      const client = new ApiClient({ apiKey: "test_key" });
      expect(client).toBeDefined();
    });

    test("creates client with custom timeout", () => {
      const client = new ApiClient({ timeout: 5000 });
      expect(client).toBeDefined();
    });
  });

  describe("setApiKey", () => {
    test("sets the api key", () => {
      client.setApiKey("new_key");
      // We can't directly test the private property, but we can verify the method doesn't throw
      expect(() => client.setApiKey("new_key")).not.toThrow();
    });
  });

  describe("ApiError", () => {
    test("creates error with all properties", () => {
      const error = new ApiError("Test error", 400, "test_code", { foo: "bar" });

      expect(error.message).toBe("Test error");
      expect(error.statusCode).toBe(400);
      expect(error.code).toBe("test_code");
      expect(error.details).toEqual({ foo: "bar" });
      expect(error.name).toBe("ApiError");
    });

    test("creates error with minimal properties", () => {
      const error = new ApiError("Test error", 500);

      expect(error.message).toBe("Test error");
      expect(error.statusCode).toBe(500);
      expect(error.code).toBeUndefined();
      expect(error.details).toBeUndefined();
    });
  });
});
