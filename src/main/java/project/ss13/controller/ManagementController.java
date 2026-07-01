package project.ss13.controller;

import jakarta.validation.Valid;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import lombok.Data;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import project.ss13.exception.BadRequestException;
import project.ss13.model.*;
import project.ss13.service.ManagementService;
import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/management")
@RequiredArgsConstructor
public class ManagementController {

    private final ManagementService managementService;

    // Helper to verify Admin privilege
    private void verifyAdmin(String userRole) {
        if (!"ADMIN".equalsIgnoreCase(userRole)) {
            throw new BadRequestException("Unauthorized access. Admin role required.");
        }
    }

    @PostMapping("/branches")
    public ResponseEntity<Branch> createBranch(
            @RequestHeader(value = "X-User-Role", defaultValue = "CUSTOMER") String userRole,
            @Valid @RequestBody Branch branch) {
        verifyAdmin(userRole);
        return new ResponseEntity<>(managementService.createBranch(branch), HttpStatus.CREATED);
    }

    @GetMapping("/branches")
    public ResponseEntity<List<Branch>> getAllBranches() {
        return ResponseEntity.ok(managementService.getAllBranches());
    }

    @PostMapping("/room-types")
    public ResponseEntity<RoomType> createRoomType(
            @RequestHeader(value = "X-User-Role", defaultValue = "CUSTOMER") String userRole,
            @Valid @RequestBody RoomType roomType) {
        verifyAdmin(userRole);
        return new ResponseEntity<>(managementService.createRoomType(roomType), HttpStatus.CREATED);
    }

    @GetMapping("/room-types")
    public ResponseEntity<List<RoomType>> getAllRoomTypes() {
        return ResponseEntity.ok(managementService.getAllRoomTypes());
    }

    @PostMapping("/rooms")
    public ResponseEntity<Room> createRoom(
            @RequestHeader(value = "X-User-Role", defaultValue = "CUSTOMER") String userRole,
            @Valid @RequestBody RoomRequest request) {
        verifyAdmin(userRole);
        return new ResponseEntity<>(
                managementService.createRoom(request.getBranchId(), request.getRoomTypeId(), request.getName()),
                HttpStatus.CREATED
        );
    }

    @GetMapping("/rooms/branch/{branchId}")
    public ResponseEntity<List<Room>> getRoomsByBranch(@PathVariable Long branchId) {
        return ResponseEntity.ok(managementService.getRoomsByBranch(branchId));
    }

    @PostMapping("/service-items")
    public ResponseEntity<ServiceItem> createServiceItem(
            @RequestHeader(value = "X-User-Role", defaultValue = "CUSTOMER") String userRole,
            @Valid @RequestBody ServiceItem item) {
        verifyAdmin(userRole);
        return new ResponseEntity<>(managementService.createServiceItem(item), HttpStatus.CREATED);
    }

    @PostMapping("/service-items/{id}/add-stock")
    public ResponseEntity<ServiceItem> addStock(
            @RequestHeader(value = "X-User-Role", defaultValue = "CUSTOMER") String userRole,
            @PathVariable Long id,
            @Valid @RequestBody StockRequest request) {
        verifyAdmin(userRole);
        return ResponseEntity.ok(managementService.addStock(id, request.getQuantity()));
    }

    @GetMapping("/service-items")
    public ResponseEntity<List<ServiceItem>> getAllServiceItems() {
        return ResponseEntity.ok(managementService.getAllServiceItems());
    }

    @GetMapping("/reports/summary")
    public ResponseEntity<Map<String, Object>> getChainSummaryReport(
            @RequestHeader(value = "X-User-Role", defaultValue = "CUSTOMER") String userRole) {
        verifyAdmin(userRole);
        return ResponseEntity.ok(managementService.getChainSummaryReport());
    }

    // Inner DTOs
    @Data
    public static class RoomRequest {
        @NotNull(message = "Branch ID is required")
        private Long branchId;

        @NotNull(message = "Room Type ID is required")
        private Long roomTypeId;

        @NotBlank(message = "Room name is required")
        private String name;
    }

    @Data
    public static class StockRequest {
        @NotNull(message = "Quantity is required")
        @Min(value = 1, message = "Quantity must be at least 1")
        private Integer quantity;
    }
}
