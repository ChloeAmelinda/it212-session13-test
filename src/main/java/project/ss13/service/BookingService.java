package project.ss13.service;

import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import project.ss13.dto.BookingRequest;
import project.ss13.dto.CheckOutResponse;
import project.ss13.exception.BadRequestException;
import project.ss13.exception.ResourceNotFoundException;
import project.ss13.model.*;
import project.ss13.repository.*;
import java.time.Duration;
import java.time.LocalDateTime;
import java.util.List;

@Service
@RequiredArgsConstructor
public class BookingService {

    private final BookingRepository bookingRepository;
    private final BranchRepository branchRepository;
    private final RoomRepository roomRepository;
    private final OrderDetailRepository orderDetailRepository;
    private final InvoiceRepository invoiceRepository;

    @Transactional
    public Booking bookRoom(BookingRequest request) {
        Branch branch = branchRepository.findById(request.getBranchId())
                .orElseThrow(() -> new ResourceNotFoundException("Branch not found"));

        Room room = roomRepository.findById(request.getRoomId())
                .orElseThrow(() -> new ResourceNotFoundException("Room not found"));

        if (!room.getBranch().getId().equals(branch.getId())) {
            throw new BadRequestException("Room does not belong to the selected branch");
        }

        if (!"AVAILABLE".equals(room.getStatus())) {
            throw new BadRequestException("Room is not available for booking. Current status: " + room.getStatus());
        }

        Booking booking = Booking.builder()
                .branch(branch)
                .room(room)
                .customerName(request.getCustomerName())
                .customerPhone(request.getCustomerPhone())
                .bookingTime(request.getBookingTime())
                .status("CONFIRMED")
                .build();

        room.setStatus("BOOKED");
        roomRepository.save(room);

        return bookingRepository.save(booking);
    }

    @Transactional
    public Booking checkIn(Long bookingId) {
        Booking booking = bookingRepository.findById(bookingId)
                .orElseThrow(() -> new ResourceNotFoundException("Booking not found"));

        if (!"CONFIRMED".equals(booking.getStatus()) && !"PENDING".equals(booking.getStatus())) {
            throw new BadRequestException("Cannot check-in. Booking status is " + booking.getStatus());
        }

        Room room = booking.getRoom();
        booking.setCheckInTime(LocalDateTime.now());
        booking.setStatus("CHECKED_IN");
        room.setStatus("OCCUPIED");

        roomRepository.save(room);
        return bookingRepository.save(booking);
    }

    @Transactional
    public CheckOutResponse checkOut(Long bookingId) {
        Booking booking = bookingRepository.findById(bookingId)
                .orElseThrow(() -> new ResourceNotFoundException("Booking not found"));

        if (!"CHECKED_IN".equals(booking.getStatus())) {
            throw new BadRequestException("Booking is not currently checked-in. Status: " + booking.getStatus());
        }

        LocalDateTime checkOutTime = LocalDateTime.now();
        booking.setCheckOutTime(checkOutTime);
        booking.setStatus("COMPLETED");

        Room room = booking.getRoom();
        room.setStatus("CLEANING");
        roomRepository.save(room);

        // Calculate hours played
        double hours = calculateHours(booking.getCheckInTime(), checkOutTime);
        double hourlyPrice = room.getRoomType().getPricePerHour();
        double roomCharge = Math.round(hours * hourlyPrice * 100.0) / 100.0;

        // Calculate service charge
        List<OrderDetail> details = orderDetailRepository.findByServiceOrderBookingId(bookingId);
        double serviceCharge = details.stream()
                .filter(d -> "DELIVERED".equals(d.getServiceOrder().getStatus()))
                .mapToDouble(d -> d.getPriceAtOrder() * d.getQuantity())
                .sum();
        serviceCharge = Math.round(serviceCharge * 100.0) / 100.0;

        double totalAmount = roomCharge + serviceCharge;

        Invoice invoice = Invoice.builder()
                .booking(booking)
                .roomCharge(roomCharge)
                .serviceCharge(serviceCharge)
                .totalAmount(totalAmount)
                .status("UNPAID")
                .build();

        invoiceRepository.save(invoice);
        bookingRepository.save(booking);

        return CheckOutResponse.builder()
                .bookingId(bookingId)
                .roomName(room.getName())
                .pricePerHour(hourlyPrice)
                .checkInTime(booking.getCheckInTime())
                .checkOutTime(checkOutTime)
                .hoursPlayed(hours)
                .roomCharge(roomCharge)
                .serviceCharge(serviceCharge)
                .totalAmount(totalAmount)
                .status("UNPAID")
                .build();
    }

    @Transactional
    public Invoice payInvoice(Long bookingId, String paymentMethod) {
        Invoice invoice = invoiceRepository.findByBookingId(bookingId)
                .orElseThrow(() -> new ResourceNotFoundException("Invoice not found for the booking"));

        if ("PAID".equals(invoice.getStatus())) {
            throw new BadRequestException("Invoice is already paid");
        }

        invoice.setStatus("PAID");
        invoice.setPaymentTime(LocalDateTime.now());
        invoice.setPaymentMethod(paymentMethod.toUpperCase());

        // Make room available again after cleaning/payment
        Room room = invoice.getBooking().getRoom();
        if ("CLEANING".equals(room.getStatus())) {
            room.setStatus("AVAILABLE");
            roomRepository.save(room);
        }

        return invoiceRepository.save(invoice);
    }

    private double calculateHours(LocalDateTime checkIn, LocalDateTime checkOut) {
        Duration duration = Duration.between(checkIn, checkOut);
        long minutes = duration.toMinutes();
        double rawHours = minutes / 60.0;
        
        // Round to nearest 15 minutes (0.25 hours) with a minimum charge of 0.25 hours
        double quarterHours = Math.round(rawHours * 4.0) / 4.0;
        return Math.max(0.25, quarterHours);
    }
}
