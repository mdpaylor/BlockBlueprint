package com.bloxblueprint.bloxblueprint.controllers;

import com.bloxblueprint.bloxblueprint.exceptions.FieldValidationException;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.MethodArgumentNotValidException;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.RestControllerAdvice;

import java.util.LinkedHashMap;
import java.util.Map;

@RestControllerAdvice
public class GlobalExceptionHandler {

    /**
     * Turns @Valid failures into 400 { "errors": { "<field>": "<message>" } }
     * so forms can show each message next to its field.
     */
    @ExceptionHandler(MethodArgumentNotValidException.class)
    public ResponseEntity<Map<String, Map<String, String>>> handleValidationErrors(
            MethodArgumentNotValidException exception
    ) {
        Map<String, String> errors = new LinkedHashMap<>();
        exception.getBindingResult().getFieldErrors().forEach(error ->
                errors.putIfAbsent(error.getField(), error.getDefaultMessage()));

        return ResponseEntity
                .status(HttpStatus.BAD_REQUEST)
                .body(Map.of("errors", errors));
    }

    /** Service-level field rules, in the same shape as @Valid failures. */
    @ExceptionHandler(FieldValidationException.class)
    public ResponseEntity<Map<String, Map<String, String>>> handleFieldValidation(
            FieldValidationException exception
    ) {
        return ResponseEntity
                .status(HttpStatus.BAD_REQUEST)
                .body(Map.of("errors", Map.of(exception.getField(), exception.getMessage())));
    }
}
