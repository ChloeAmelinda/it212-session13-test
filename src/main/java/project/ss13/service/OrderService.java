package project.ss13.service;

import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import project.ss13.dto.OrderItemRequest;
import project.ss13.dto.OrderRequest;
import project.ss13.exception.BadRequestException;
import project.ss13.exception.ResourceNotFoundException;
import project.ss13.model.Booking;
import project.ss13.model.OrderDetail;
import project.ss13.model.ServiceItem;
import project.ss13.model.ServiceOrder;
import project.ss13.repository.BookingRepository;
import project.ss13.repository.OrderDetailRepository;
import project.ss13.repository.ServiceItemRepository;
import project.ss13.repository.ServiceOrderRepository;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.List;

@Service
@RequiredArgsConstructor
public class OrderService {

    private final ServiceOrderRepository serviceOrderRepository;
    private final OrderDetailRepository orderDetailRepository;
    private final ServiceItemRepository serviceItemRepository;
    private final BookingRepository bookingRepository;

    @Transactional
    public ServiceOrder placeOrder(OrderRequest request) {
        Booking booking = bookingRepository.findById(request.getBookingId())
                .orElseThrow(() -> new ResourceNotFoundException("Booking not found"));

        if (!"CHECKED_IN".equals(booking.getStatus())) {
            throw new BadRequestException("Cannot order services. Booking is not active (checked-in). Status: " + booking.getStatus());
        }

        ServiceOrder order = ServiceOrder.builder()
                .booking(booking)
                .orderTime(LocalDateTime.now())
                .status("PENDING")
                .build();

        ServiceOrder savedOrder = serviceOrderRepository.save(order);
        List<OrderDetail> details = new ArrayList<>();

        for (OrderItemRequest itemReq : request.getItems()) {
            ServiceItem item = serviceItemRepository.findById(itemReq.getServiceItemId())
                    .orElseThrow(() -> new ResourceNotFoundException("Service item not found with ID: " + itemReq.getServiceItemId()));

            if (item.getStock() < itemReq.getQuantity()) {
                throw new BadRequestException("Insufficient stock for item: " + item.getName() + ". Available: " + item.getStock());
            }

            // Deduct stock
            item.setStock(item.getStock() - itemReq.getQuantity());
            serviceItemRepository.save(item);

            OrderDetail detail = OrderDetail.builder()
                    .serviceOrder(savedOrder)
                    .serviceItem(item)
                    .quantity(itemReq.getQuantity())
                    .priceAtOrder(item.getPrice())
                    .build();

            details.add(orderDetailRepository.save(detail));
        }

        return savedOrder;
    }

    @Transactional
    public ServiceOrder deliverOrder(Long orderId) {
        ServiceOrder order = serviceOrderRepository.findById(orderId)
                .orElseThrow(() -> new ResourceNotFoundException("Service order not found"));

        if (!"PENDING".equals(order.getStatus())) {
            throw new BadRequestException("Order is already processed. Current status: " + order.getStatus());
        }

        order.setStatus("DELIVERED");
        return serviceOrderRepository.save(order);
    }

    @Transactional
    public ServiceOrder cancelOrder(Long orderId) {
        ServiceOrder order = serviceOrderRepository.findById(orderId)
                .orElseThrow(() -> new ResourceNotFoundException("Service order not found"));

        if (!"PENDING".equals(order.getStatus())) {
            throw new BadRequestException("Only pending orders can be cancelled. Current status: " + order.getStatus());
        }

        order.setStatus("CANCELLED");

        // Restore stock
        List<OrderDetail> details = orderDetailRepository.findByServiceOrderId(orderId);
        for (OrderDetail detail : details) {
            ServiceItem item = detail.getServiceItem();
            item.setStock(item.getStock() + detail.getQuantity());
            serviceItemRepository.save(item);
        }

        return serviceOrderRepository.save(order);
    }

    public List<ServiceOrder> getOrdersByBooking(Long bookingId) {
        return serviceOrderRepository.findByBookingId(bookingId);
    }
}
