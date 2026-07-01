package project.ss13.controller;

import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import project.ss13.dto.OrderRequest;
import project.ss13.exception.BadRequestException;
import project.ss13.model.ServiceOrder;
import project.ss13.service.OrderService;
import java.util.List;

@RestController
@RequestMapping("/api/orders")
@RequiredArgsConstructor
public class OrderController {

    private final OrderService orderService;

    @PostMapping
    public ResponseEntity<ServiceOrder> placeOrder(
            @RequestHeader(value = "X-User-Role", defaultValue = "CUSTOMER") String userRole,
            @Valid @RequestBody OrderRequest request) {
        
        if ("CUSTOMER".equalsIgnoreCase(userRole)) {
            throw new BadRequestException("Customers cannot place orders directly through the system. Receptionist or Admin role required.");
        }
        return new ResponseEntity<>(orderService.placeOrder(request), HttpStatus.CREATED);
    }

    @PostMapping("/{id}/deliver")
    public ResponseEntity<ServiceOrder> deliverOrder(
            @RequestHeader(value = "X-User-Role", defaultValue = "CUSTOMER") String userRole,
            @PathVariable Long id) {
        
        if ("CUSTOMER".equalsIgnoreCase(userRole)) {
            throw new BadRequestException("Only staff (receptionists/admins) can deliver orders.");
        }
        return ResponseEntity.ok(orderService.deliverOrder(id));
    }

    @PostMapping("/{id}/cancel")
    public ResponseEntity<ServiceOrder> cancelOrder(
            @RequestHeader(value = "X-User-Role", defaultValue = "CUSTOMER") String userRole,
            @PathVariable Long id) {
        
        if ("CUSTOMER".equalsIgnoreCase(userRole)) {
            throw new BadRequestException("Only staff can cancel orders.");
        }
        return ResponseEntity.ok(orderService.cancelOrder(id));
    }

    @GetMapping("/booking/{bookingId}")
    public ResponseEntity<List<ServiceOrder>> getOrdersByBooking(
            @RequestHeader(value = "X-User-Role", defaultValue = "CUSTOMER") String userRole,
            @PathVariable Long bookingId) {
        
        return ResponseEntity.ok(orderService.getOrdersByBooking(bookingId));
    }
}
