package project.ss13.dto;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;
import java.time.LocalDateTime;

@Data
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class CheckOutResponse {
    private Long bookingId;
    private String roomName;
    private Double pricePerHour;
    private LocalDateTime checkInTime;
    private LocalDateTime checkOutTime;
    private Double hoursPlayed;
    private Double roomCharge;
    private Double serviceCharge;
    private Double totalAmount;
    private String status; // UNPAID, PAID
}
