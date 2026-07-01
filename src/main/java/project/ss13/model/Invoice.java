package project.ss13.model;

import jakarta.persistence.*;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;
import java.time.LocalDateTime;

@Entity
@Table(name = "invoices")
@Data
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class Invoice {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @OneToOne(optional = false)
    @JoinColumn(name = "booking_id", unique = true)
    private Booking booking;

    @Column(nullable = false)
    private Double roomCharge;

    @Column(nullable = false)
    private Double serviceCharge;

    @Column(nullable = false)
    private Double totalAmount;

    private LocalDateTime paymentTime;
    private String paymentMethod; // CASH, CARD, TRANSFER

    @Column(nullable = false)
    private String status; // UNPAID, PAID
}
