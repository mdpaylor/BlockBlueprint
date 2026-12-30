package com.bloxblueprint.bloxblueprint.exceptions;

import lombok.Getter;

/**
 * A request field that passed @Valid but breaks a rule only the service can
 * check (e.g. a parent from another experience). GlobalExceptionHandler turns
 * it into the same 400 { "errors": { field: message } } shape as @Valid errors.
 */
@Getter
public class FieldValidationException extends RuntimeException {
    private final String field;

    public FieldValidationException(String field, String message) {
        super(message);
        this.field = field;
    }
}
