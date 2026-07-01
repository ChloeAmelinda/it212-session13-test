package project.ss13.controller;

import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import project.ss13.dto.BookingRequest;
import project.ss13.dto.CheckOutResponse;
import project.ss13.dto.PaymentRequest;
import project.ss13.exception.BadRequestException;
import project.ss13.model.Booking;
import project.ss13.model.Invoice;
import project.ss13.service.BookingService;

@RestController
@RequestMapping("/api/bookings")
@RequiredArgsConstructor
public class BookingController {

    private final BookingService bookingService;

    @PostMapping
    public ResponseEntity<Booking> bookRoom(
            @RequestHeader(value = "X-User-Role", defaultValue = "CUSTOMER") String userRole,
            @Valid @RequestBody BookingRequest request) {
        
        // Customers, receptionists, and admins can book rooms
        return new ResponseEntity<>(bookingService.bookRoom(request), HttpStatus.CREATED);
    }

    @PostMapping("/{id}/check-in")
    public ResponseEntity<Booking> checkIn(
            @RequestHeader(value = "X-User-Role", defaultValue = "CUSTOMER") String userRole,
            @PathVariable Long id) {
        
        if ("CUSTOMER".equalsIgnoreCase(userRole)) {
            throw new BadRequestException("Customers are not authorized to process check-in. Receptionist or Admin role required.");
        }
        return ResponseEntity.ok(bookingService.checkIn(id));
    }

    @PostMapping("/{id}/check-out")
    public ResponseEntity<CheckOutResponse> checkOut(
            @RequestHeader(value = "X-User-Role", defaultValue = "CUSTOMER") String userRole,
            @PathVariable Long id) {
        
        if ("CUSTOMER".equalsIgnoreCase(userRole)) {
            throw new BadRequestException("Customers are not authorized to process check-out. Receptionist or Admin role required.");
        }
        return ResponseEntity.ok(bookingService.checkOut(id));
    }

    @PostMapping("/{id}/pay")
    public ResponseEntity<Invoice> payInvoice(
            @RequestHeader(value = "X-User-Role", defaultValue = "CUSTOMER") String userRole,
            @PathVariable Long id,
            @Valid @RequestBody PaymentRequest request) {
        
        if ("CUSTOMER".equalsIgnoreCase(userRole)) {
            throw new BadRequestException("Customers cannot settle payments. Receptionist or Admin role required.");
        }
        return ResponseEntity.ok(bookingService.payInvoice(id, request.getPaymentMethod()));
    }
}
