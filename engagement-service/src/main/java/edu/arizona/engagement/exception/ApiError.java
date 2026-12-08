package edu.arizona.engagement.exception;

import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;

/** The body of an error response, in the same shape as the gateway's fallback and the 401/403 answers. */
public record ApiError(int status, String error, String message) {

    static ResponseEntity<ApiError> response(HttpStatus status, String message) {
        return ResponseEntity.status(status).body(new ApiError(status.value(), status.getReasonPhrase(), message));
    }
}
