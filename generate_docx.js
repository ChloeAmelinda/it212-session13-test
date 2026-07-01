const https = require('https');
const fs = require('fs');
const path = require('path');
const { 
    Document, 
    Packer, 
    Paragraph, 
    TextRun, 
    Table, 
    TableRow, 
    TableCell, 
    ImageRun, 
    AlignmentType, 
    HeadingLevel, 
    WidthType, 
    BorderStyle, 
    Header, 
    Footer,
    PageNumber
} = require('docx');

// Diagrams definitions
const useCaseMermaid = `graph TD
    classDef actor fill:#d1e7dd,stroke:#0f5132,stroke-width:2px;
    classDef uc fill:#fff3cd,stroke:#664d03,stroke-width:1px;
    
    subgraph Actors
        C[Khách hàng]:::actor
        R[Tiếp tân / Thu ngân]:::actor
        A[Admin / Quản lý]:::actor
    end
    
    subgraph KaraokePOS ["Hệ thống Karaoke Booking & POS"]
        UC1(Xem phòng & Chi nhánh):::uc
        UC2(Đặt phòng online):::uc
        UC3(Nhận phòng - Check-in):::uc
        UC4(Gọi dịch vụ - POS Order):::uc
        UC5(Giao đồ / Hủy order):::uc
        UC6(Trả phòng - Check-out):::uc
        UC7(Thanh toán hóa đơn):::uc
        UC8(Quản lý chi nhánh & phòng):::uc
        UC9(Quản lý kho & thực đơn):::uc
        UC10(Xem thống kê & doanh thu):::uc
    end
    
    C --> UC1
    C --> UC2
    
    R --> UC3
    R --> UC4
    R --> UC5
    R --> UC6
    R --> UC7
    
    A --> UC8
    A --> UC9
    A --> UC10`;

const erdMermaid = `erDiagram
    BRANCH ||--o{ ROOM : contains
    ROOM_TYPE ||--o{ ROOM : defines
    ROOM ||--o{ BOOKING : reserved_by
    BRANCH ||--o{ BOOKING : has
    BOOKING ||--o{ SERVICE_ORDER : places
    BOOKING ||--o| INVOICE : generates
    SERVICE_ORDER ||--o{ ORDER_DETAIL : contains
    SERVICE_ITEM ||--o{ ORDER_DETAIL : ordered_in`;

// Download helper
function downloadDiagram(mermaidCode) {
    return new Promise((resolve, reject) => {
        const base64 = Buffer.from(mermaidCode).toString('base64');
        const url = 'https://mermaid.ink/img/' + base64;
        
        console.log(`Downloading diagram from: ${url.substring(0, 60)}...`);
        https.get(url, (res) => {
            if (res.statusCode !== 200) {
                reject(new Error(`Failed to download. Status code: ${res.statusCode}`));
                return;
            }
            const chunks = [];
            res.on('data', (chunk) => chunks.push(chunk));
            res.on('end', () => resolve(Buffer.concat(chunks)));
        }).on('error', (err) => reject(err));
    });
}

// Formatting helpers
function createTitle(text) {
    return new Paragraph({
        text: text,
        heading: HeadingLevel.TITLE,
        alignment: AlignmentType.CENTER,
        spacing: { before: 400, after: 200 }
    });
}

function createHeading1(text) {
    return new Paragraph({
        text: text,
        heading: HeadingLevel.HEADING_1,
        spacing: { before: 360, after: 120 },
        keepWithNext: true
    });
}

function createHeading2(text) {
    return new Paragraph({
        text: text,
        heading: HeadingLevel.HEADING_2,
        spacing: { before: 240, after: 100 },
        keepWithNext: true
    });
}

function createHeading3(text) {
    return new Paragraph({
        text: text,
        heading: HeadingLevel.HEADING_3,
        spacing: { before: 180, after: 60 },
        keepWithNext: true
    });
}

function createTextParagraph(text, isItalic = false) {
    return new Paragraph({
        children: [
            new TextRun({
                text: text,
                size: 24, // 12pt
                font: "Times New Roman",
                italic: isItalic
            })
        ],
        spacing: { line: 360, after: 120 } // 1.5 line spacing, 6pt after
    });
}

function createBulletPoint(text) {
    return new Paragraph({
        children: [
            new TextRun({
                text: "•  " + text,
                size: 24,
                font: "Times New Roman"
            })
        ],
        spacing: { line: 300, after: 60 },
        indent: { left: 360 }
    });
}

function createTableHeaderCell(text, widthPercent) {
    return new TableCell({
        width: { size: widthPercent, type: WidthType.PERCENTAGE },
        shading: { fill: "365F91" }, // Dark blue
        children: [
            new Paragraph({
                children: [
                    new TextRun({
                        text: text,
                        bold: true,
                        color: "FFFFFF",
                        size: 20,
                        font: "Times New Roman"
                    })
                ],
                alignment: AlignmentType.CENTER,
                spacing: { before: 100, after: 100 }
            })
        ]
    });
}

function createTableCell(text, isBold = false, align = AlignmentType.LEFT, widthPercent = null) {
    const properties = {};
    if (widthPercent !== null) {
        properties.width = { size: widthPercent, type: WidthType.PERCENTAGE };
    }
    
    return new TableCell({
        ...properties,
        children: [
            new Paragraph({
                children: [
                    new TextRun({
                        text: text,
                        bold: isBold,
                        size: 20,
                        font: "Times New Roman"
                    })
                ],
                alignment: align,
                spacing: { before: 80, after: 80 }
            })
        ]
    });
}

async function buildDocument() {
    console.log("Starting diagram download...");
    let useCaseImageBuffer, erdImageBuffer;
    try {
        useCaseImageBuffer = await downloadDiagram(useCaseMermaid);
        erdImageBuffer = await downloadDiagram(erdMermaid);
        console.log("Diagrams downloaded successfully.");
    } catch (err) {
        console.error("Failed to download diagrams, using placeholders.", err);
        // Create mock empty 1x1 buffer as fallback
        useCaseImageBuffer = Buffer.alloc(0);
        erdImageBuffer = Buffer.alloc(0);
    }

    const docChildren = [];

    // --- COVER PAGE ---
    docChildren.push(new Paragraph({ text: "", spacing: { before: 800 } }));
    docChildren.push(new Paragraph({
        children: [
            new TextRun({
                text: "TRƯỜNG ĐẠI HỌC CÔNG NGHỆ BƯU CHÍNH VIỄN THÔNG\nKHOA CÔNG NGHỆ THÔNG TIN",
                bold: true,
                size: 28,
                font: "Times New Roman"
            })
        ],
        alignment: AlignmentType.CENTER,
        spacing: { after: 1500 }
    }));

    docChildren.push(new Paragraph({
        children: [
            new TextRun({
                text: "TÀI LIỆU ĐẶC TẢ HỆ THỐNG (SRS)\nDỰ ÁN QUẢN LÝ CHUỖI KARAOKE & POS",
                bold: true,
                size: 36,
                font: "Times New Roman",
                color: "1F497D"
            })
        ],
        alignment: AlignmentType.CENTER,
        spacing: { after: 1200 }
    }));

    docChildren.push(new Paragraph({
        children: [
            new TextRun({
                text: "Chủ đề: Hệ thống Đặt phòng & Quản lý Dịch vụ Thanh toán (POS) chuỗi Karaoke",
                size: 26,
                font: "Times New Roman",
                italic: true
            })
        ],
        alignment: AlignmentType.CENTER,
        spacing: { after: 2000 }
    }));

    docChildren.push(new Paragraph({
        children: [
            new TextRun({
                text: "Giảng viên hướng dẫn: Bộ môn Hệ thống Thông tin\nSinh viên thực hiện: Vũ Thư Trang\nMã sinh viên: PTIT198\nLớp: IT212 - SS13",
                bold: true,
                size: 26,
                font: "Times New Roman"
            })
        ],
        alignment: AlignmentType.LEFT,
        indent: { left: 1440 },
        spacing: { after: 1500 }
    }));

    docChildren.push(new Paragraph({
        children: [
            new TextRun({
                text: "Hà Nội, Tháng 7 năm 2026",
                bold: true,
                size: 24,
                font: "Times New Roman"
            })
        ],
        alignment: AlignmentType.CENTER
    }));

    // Page Break
    docChildren.push(new Paragraph({ text: "", pageBreakBefore: true }));

    // --- TABLE OF CONTENTS (MỤC LỤC GIẢ LẬP) ---
    docChildren.push(createHeading1("MỤC LỤC"));
    
    const tocItems = [
        ["1. GIỚI THIỆU HỆ THỐNG (INTRODUCTION)", "3"],
        ["1.1. Bối cảnh dự án", "3"],
        ["1.2. Mục tiêu hệ thống", "3"],
        ["2. THIẾT KẾ KIẾN TRÚC & PHÂN HỆ CỐT LÕI (ARCHITECTURE)", "4"],
        ["2.1. Phân hệ chức năng chính (Modules)", "4"],
        ["2.2. Đối tượng sử dụng (Actors)", "4"],
        ["2.3. User Stories (Kịch bản người dùng)", "4"],
        ["3. ĐẶC TẢ CA SỬ DỤNG (USE CASE DIAGRAM)", "6"],
        ["3.1. Sơ đồ Use Case tổng quan", "6"],
        ["3.2. Đặc tả chi tiết các Use Case chính", "6"],
        ["4. THIẾT KẾ CƠ SỞ DỮ LIỆU (DATABASE DESIGN & ERD)", "8"],
        ["4.1. Sơ đồ thực thể mối quan hệ ERD", "8"],
        ["4.2. Cấu trúc chi tiết các bảng cơ sở dữ liệu", "8"],
        ["5. ĐẶC TẢ RESTFUL API ENDPOINTS (API SPECIFICATION)", "11"],
        ["5.1. Phân hệ Đặt phòng & Trạng thái phòng (Room Booking)", "11"],
        ["5.2. Phân hệ POS Order & Dịch vụ (POS Service)", "11"],
        ["5.3. Phân hệ Quản lý & Báo cáo (Management & Billing)", "12"],
        ["6. KẾ HOẠCH KIỂM THỬ VÀ KẾT QUẢ (TESTING & RESULTS)", "13"],
        ["6.1. Quy trình Test Case tích hợp tự động", "13"],
        ["6.2. Kết quả kiểm thử hệ thống", "13"]
    ];

    for (const item of tocItems) {
        docChildren.push(new Paragraph({
            children: [
                new TextRun({
                    text: item[0].padEnd(80, "."),
                    size: 22,
                    font: "Times New Roman"
                }),
                new TextRun({
                    text: item[1],
                    bold: true,
                    size: 22,
                    font: "Times New Roman"
                })
            ],
            spacing: { line: 300, after: 60 }
        }));
    }

    docChildren.push(new Paragraph({ text: "", pageBreakBefore: true }));

    // --- 1. GIỚI THIỆU HỆ THỐNG ---
    docChildren.push(createHeading1("1. GIỚI THIỆU HỆ THỐNG (INTRODUCTION)"));
    docChildren.push(createHeading2("1.1. Bối cảnh dự án"));
    docChildren.push(createTextParagraph(
        "Kinh doanh dịch vụ Karaoke hiện nay không chỉ dừng lại ở quy mô đơn lẻ mà đang phát triển mạnh mẽ theo mô hình chuỗi chi nhánh lớn. Việc quản lý thủ công trước đây bộc lộ nhiều điểm yếu như: tính toán sai lệch giờ hát, thất thoát vật tư hàng hóa tại quầy bar, và thiếu số liệu đồng bộ báo cáo doanh thu theo thời gian thực về trụ sở chính. Để nâng cao chất lượng vận hành và tối ưu hóa trải nghiệm khách hàng, dự án Hệ thống Quản lý Chuỗi Karaoke & POS được đề xuất nhằm cung cấp giải pháp chuyển đổi số toàn diện."
    ));

    docChildren.push(createHeading2("1.2. Mục tiêu hệ thống"));
    docChildren.push(createTextParagraph(
        "Hệ thống hướng đến việc cung cấp một giải pháp quản lý hoạt động đặt phòng trực tuyến dành cho khách hàng, kết hợp với phân hệ POS phục vụ gọi món/dịch vụ trực tiếp tại phòng của thu ngân, và giao diện báo cáo tổng quan dành cho ban quản lý. Hệ thống giải quyết các mục tiêu cốt lõi sau:"
    ));
    docChildren.push(createBulletPoint("Chuẩn hóa quy trình đặt phòng, check-in, check-out khép kín theo thời gian thực."));
    docChildren.push(createBulletPoint("Quản lý chính xác giá giờ hát linh hoạt theo loại phòng (VIP, Deluxe, Standard)."));
    docChildren.push(createBulletPoint("Quản lý xuất nhập kho vật tư hàng hóa, tự động khấu trừ tồn kho khi bán hàng."));
    docChildren.push(createBulletPoint("Tính toán hóa đơn tự động bằng thuật toán làm tròn thời gian khoa học, minh bạch."));
    docChildren.push(createBulletPoint("Theo dõi doanh thu, hiệu suất hoạt động phòng hát chuỗi chi nhánh tức thời."));

    // --- 2. THIẾT KẾ KIẾN TRÚC & PHÂN HỆ CỐT LÕI ---
    docChildren.push(createHeading1("2. THIẾT KẾ KIẾN TRÚC & PHÂN HỆ CỐT LÕI (ARCHITECTURE)"));
    docChildren.push(createHeading2("2.1. Phân hệ chức năng chính (Modules)"));
    docChildren.push(createTextParagraph(
        "Hệ thống được thiết kế chia làm 3 phân hệ (module) nghiệp vụ cốt lõi, có mối liên kết chặt chẽ:"
    ));
    docChildren.push(createBulletPoint("Module 1: Quản lý Đặt phòng & Trạng thái phòng (Booking & Room Management): Hỗ trợ khách đặt phòng trống trực tuyến, nhân viên thực hiện check-in nhận phòng, cập nhật trạng thái phòng qua các chu kỳ khả dụng (AVAILABLE, BOOKED, OCCUPIED, CLEANING)."));
    docChildren.push(createBulletPoint("Module 2: POS Order & Dịch vụ (POS Order & Inventory): Cung cấp tính năng gọi đồ ăn uống (bia, nước ngọt, đĩa trái cây...) tại quầy bar hoặc trực tiếp tại phòng, quản lý xuất kho và tự động bù trừ số lượng tồn kho tức thì."));
    docChildren.push(createBulletPoint("Module 3: Hóa đơn & Thanh toán (Billing & Payment): Tự động tính toán tổng số giờ hát dựa trên khoảng thời gian check-in và check-out thực tế (làm tròn đến 15 phút), cộng dồn với tổng chi phí dịch vụ đồ ăn để xuất hóa đơn thanh toán cho khách hàng."));

    docChildren.push(createHeading2("2.2. Đối tượng sử dụng (Actors)"));
    docChildren.push(createTextParagraph(
        "Hệ thống đáp ứng nhu cầu sử dụng của ít nhất 3 nhóm đối tượng người dùng (Actors) chính với các quyền hạn cụ thể:"
    ));
    docChildren.push(createBulletPoint("Khách hàng (Customer): Có quyền xem danh sách phòng trống, thông tin chi nhánh và tiến hành đặt lịch phòng hát trước trực tuyến qua số điện thoại cá nhân."));
    docChildren.push(createBulletPoint("Tiếp tân / Thu ngân (Receptionist / Cashier): Là nhân viên vận hành trực tiếp tại quán. Có nhiệm vụ xác nhận đặt phòng, check-in khi khách đến, gọi thêm dịch vụ đồ ăn uống cho khách hát, kết xuất hóa đơn check-out và xác nhận khách thanh toán hóa đơn."));
    docChildren.push(createBulletPoint("Quản lý / Admin (Admin / Manager): Có quyền hạn cao nhất trong hệ thống. Quản trị danh mục chi nhánh, khai báo phòng hát mới, thiết lập giá tiền giờ hát cho từng loại phòng, cập nhật kho thực đơn dịch vụ và xem các số liệu báo cáo doanh thu tổng quan của cả chuỗi karaoke."));

    docChildren.push(createHeading2("2.3. User Stories (Kịch bản người dùng)"));
    
    // User Stories Table
    const usRows = [
        new TableRow({
            children: [
                createTableHeaderCell("Mã US", "15%"),
                createTableHeaderCell("Vai trò (Actor)", "20%"),
                createTableHeaderCell("Mong muốn (User Story)", "50%"),
                createTableHeaderCell("Độ ưu tiên", "15%")
            ]
        }),
        new TableRow({
            children: [
                createTableCell("US-01", true, AlignmentType.CENTER),
                createTableCell("Khách hàng"),
                createTableCell("Tôi muốn xem phòng trống và giá tiền giờ hát online để tôi chủ động lựa chọn phòng phù hợp trước khi đến."),
                createTableCell("High", false, AlignmentType.CENTER)
            ]
        }),
        new TableRow({
            children: [
                createTableCell("US-02", true, AlignmentType.CENTER),
                createTableCell("Khách hàng"),
                createTableCell("Tôi muốn đặt phòng online trước để đảm bảo tôi có phòng trống vào khung giờ mong muốn khi đến hát."),
                createTableCell("High", false, AlignmentType.CENTER)
            ]
        }),
        new TableRow({
            children: [
                createTableCell("US-03", true, AlignmentType.CENTER),
                createTableCell("Tiếp tân"),
                createTableCell("Tôi muốn thực hiện check-in cho khách hàng đã đặt phòng để hệ thống bắt đầu đếm thời gian hát tự động."),
                createTableCell("High", false, AlignmentType.CENTER)
            ]
        }),
        new TableRow({
            children: [
                createTableCell("US-04", true, AlignmentType.CENTER),
                createTableCell("Tiếp tân / Thu ngân"),
                createTableCell("Tôi muốn nhập đơn order đồ uống và đồ ăn nhẹ cho khách khi họ yêu cầu trực tiếp từ phòng hát để cộng dồn vào hóa đơn."),
                createTableCell("High", false, AlignmentType.CENTER)
            ]
        }),
        new TableRow({
            children: [
                createTableCell("US-05", true, AlignmentType.CENTER),
                createTableCell("Tiếp tân / Thu ngân"),
                createTableCell("Tôi muốn thực hiện check-out để dừng giờ hát, xuất hóa đơn tổng hợp phí phòng và dịch vụ chi tiết cho khách."),
                createTableCell("High", false, AlignmentType.CENTER)
            ]
        }),
        new TableRow({
            children: [
                createTableCell("US-06", true, AlignmentType.CENTER),
                createTableCell("Quản lý / Admin"),
                createTableCell("Tôi muốn thiết lập bảng giá phòng hát theo loại phòng (VIP, Standard) và quản lý số lượng kho hàng hóa dịch vụ."),
                createTableCell("Medium", false, AlignmentType.CENTER)
            ]
        }),
        new TableRow({
            children: [
                createTableCell("US-07", true, AlignmentType.CENTER),
                createTableCell("Quản lý / Admin"),
                createTableCell("Tôi muốn xem báo cáo doanh thu chuỗi chi nhánh và tỷ lệ sử dụng phòng trống để đánh giá hiệu quả kinh doanh."),
                createTableCell("Medium", false, AlignmentType.CENTER)
            ]
        })
    ];

    docChildren.push(new Table({
        width: { size: 100, type: WidthType.PERCENTAGE },
        rows: usRows
    }));

    docChildren.push(new Paragraph({ text: "", pageBreakBefore: true }));

    // --- 3. ĐẶC TẢ CA SỬ DỤNG ---
    docChildren.push(createHeading1("3. ĐẶC TẢ CA SỬ DỤNG (USE CASE DIAGRAM)"));
    docChildren.push(createHeading2("3.1. Sơ đồ Use Case tổng quan"));
    docChildren.push(createTextParagraph(
        "Dưới đây là sơ đồ Use Case thể hiện sự tương tác của 3 Actor (Customer, Receptionist, Admin) đối với các nhóm chức năng chính trong hệ thống quản lý đặt phòng và POS:"
    ));

    if (useCaseImageBuffer.length > 0) {
        docChildren.push(new Paragraph({
            children: [
                new ImageRun({
                    data: useCaseImageBuffer,
                    transformation: {
                        width: 480,
                        height: 380
                    }
                })
            ],
            alignment: AlignmentType.CENTER,
            spacing: { after: 120 }
        }));
        docChildren.push(new Paragraph({
            children: [
                new TextRun({
                    text: "Hình 3.1: Sơ đồ Use Case tổng quan hệ thống Karaoke Booking & POS",
                    italic: true,
                    size: 20,
                    font: "Times New Roman"
                })
            ],
            alignment: AlignmentType.CENTER,
            spacing: { after: 240 }
        }));
    } else {
        docChildren.push(createTextParagraph("[Ảnh Sơ đồ Use Case lỗi tải từ API]", true));
    }

    docChildren.push(createHeading2("3.2. Đặc tả chi tiết các Use Case chính"));
    docChildren.push(createHeading3("3.2.1. Ca sử dụng: Đặt phòng online (Online Booking)"));
    docChildren.push(createBulletPoint("Mô tả: Khách hàng chọn chi nhánh, phòng trống, nhập tên, số điện thoại để thực hiện đặt phòng trước trực tuyến."));
    docChildren.push(createBulletPoint("Tác nhân chính: Khách hàng (Customer)."));
    docChildren.push(createBulletPoint("Tiền điều kiện: Phòng chọn phải đang ở trạng thái trống (AVAILABLE)."));
    docChildren.push(createBulletPoint("Luồng sự kiện chính: Khách hàng chọn phòng -> Nhập thông tin đặt chỗ -> Hệ thống ghi nhận trạng thái booking là CONFIRMED, khóa trạng thái phòng thành BOOKED để giữ phòng."));

    docChildren.push(createHeading3("3.2.2. Ca sử dụng: Gọi món & Dịch vụ (POS Service Order)"));
    docChildren.push(createBulletPoint("Mô tả: Tiếp tân nhập thông tin gọi món ăn, đồ uống cho phòng đang hát dựa trên mã đặt phòng check-in."));
    docChildren.push(createBulletPoint("Tác nhân chính: Tiếp tân / Thu ngân (Receptionist / Cashier)."));
    docChildren.push(createBulletPoint("Tiền điều kiện: Phòng hát phải đang hoạt động hát (OCCUPIED)."));
    docChildren.push(createBulletPoint("Hành vi nghiệp vụ đặc biệt: Hệ thống tự động kiểm tra số lượng tồn kho (stock) của món đồ được gọi. Nếu còn đủ hàng, trừ tồn kho món đồ đó và tạo bản ghi order ở trạng thái PENDING. Nếu không đủ hàng, trả về thông báo lỗi hết hàng. Sau khi phục vụ giao đồ đến phòng, tiếp tân cập nhật đơn order thành DELIVERED để hệ thống cộng dồn phí vào hóa đơn cuối cùng."));

    docChildren.push(createHeading3("3.2.3. Ca sử dụng: Trả phòng và tính hóa đơn (Check-out & Invoice)"));
    docChildren.push(createBulletPoint("Mô tả: Thực hiện dừng thời gian hát, cộng dồn tiền giờ hát và các chi phí dịch vụ đồ ăn để lập hóa đơn thanh toán cho khách."));
    docChildren.push(createBulletPoint("Tác nhân chính: Tiếp tân / Thu ngân."));
    docChildren.push(createBulletPoint("Nghiệp vụ tính giờ đặc biệt: Lấy thời gian check-out trừ thời gian check-in. Giờ hát lẻ được làm tròn lên/xuống theo nấc 15 phút (0.25 giờ) để đảm bảo tính minh bạch. Nếu thời gian sử dụng phòng nhỏ hơn 15 phút, hệ thống sẽ áp dụng mức tính tiền tối thiểu là 15 phút sử dụng."));
    docChildren.push(createBulletPoint("Quy trình hoàn tất: Hóa đơn được tạo ở trạng thái chưa thanh toán (UNPAID). Trạng thái phòng chuyển sang dọn dẹp (CLEANING). Sau khi thu ngân nhận tiền của khách và bấm xác nhận thanh toán (PAID), trạng thái phòng sẽ tự động chuyển từ CLEANING về AVAILABLE để mở khóa phòng hát đón lượt khách mới."));

    docChildren.push(new Paragraph({ text: "", pageBreakBefore: true }));

    // --- 4. THIẾT KẾ CƠ SỞ DỮ LIỆU ---
    docChildren.push(createHeading1("4. THIẾT KẾ CƠ SỞ DỮ LIỆU (DATABASE DESIGN & ERD)"));
    docChildren.push(createHeading2("4.1. Sơ đồ thực thể mối quan hệ ERD"));
    docChildren.push(createTextParagraph(
        "Sơ đồ mối quan hệ thực thể (ERD) thể hiện đầy đủ cấu trúc liên kết cơ sở dữ liệu quan hệ cho các nghiệp vụ chính của chuỗi karaoke:"
    ));

    if (erdImageBuffer.length > 0) {
        docChildren.push(new Paragraph({
            children: [
                new ImageRun({
                    data: erdImageBuffer,
                    transformation: {
                        width: 480,
                        height: 300
                    }
                })
            ],
            alignment: AlignmentType.CENTER,
            spacing: { after: 120 }
        }));
        docChildren.push(new Paragraph({
            children: [
                new TextRun({
                    text: "Hình 4.1: Sơ đồ Thực thể Mối quan hệ ERD hệ thống Karaoke",
                    italic: true,
                    size: 20,
                    font: "Times New Roman"
                })
            ],
            alignment: AlignmentType.CENTER,
            spacing: { after: 240 }
        }));
    } else {
        docChildren.push(createTextParagraph("[Ảnh Sơ đồ ERD lỗi tải từ API]", true));
    }

    docChildren.push(createHeading2("4.2. Cấu trúc chi tiết các bảng cơ sở dữ liệu"));
    
    // --- 4.2.1. Bảng Branches ---
    docChildren.push(createHeading3("4.2.1. Bảng Branches (Danh mục Chi nhánh)"));
    docChildren.push(new Table({
        width: { size: 100, type: WidthType.PERCENTAGE },
        rows: [
            new TableRow({
                children: [
                    createTableHeaderCell("Tên cột", "25%"),
                    createTableHeaderCell("Kiểu dữ liệu", "25%"),
                    createTableHeaderCell("Ràng buộc", "20%"),
                    createTableHeaderCell("Mô tả nghĩa", "30%")
                ]
            }),
            new TableRow({ children: [createTableCell("id", true), createTableCell("BIGINT"), createTableCell("PK, Auto Increment"), createTableCell("Khóa chính chi nhánh")] }),
            new TableRow({ children: [createTableCell("name"), createTableCell("VARCHAR(255)"), createTableCell("NOT NULL"), createTableCell("Tên chi nhánh karaoke")] }),
            new TableRow({ children: [createTableCell("address"), createTableCell("VARCHAR(500)"), createTableCell("NOT NULL"), createTableCell("Địa chỉ chi nhánh")] }),
            new TableRow({ children: [createTableCell("phone"), createTableCell("VARCHAR(20)"), createTableCell("NOT NULL"), createTableCell("Số điện thoại liên hệ")] })
        ]
    }));

    // --- 4.2.2. Bảng RoomTypes ---
    docChildren.push(new Paragraph({ text: "", spacing: { before: 120 } }));
    docChildren.push(createHeading3("4.2.2. Bảng RoomTypes (Danh mục Loại phòng & Bảng giá)"));
    docChildren.push(new Table({
        width: { size: 100, type: WidthType.PERCENTAGE },
        rows: [
            new TableRow({
                children: [
                    createTableHeaderCell("Tên cột", "25%"),
                    createTableHeaderCell("Kiểu dữ liệu", "25%"),
                    createTableHeaderCell("Ràng buộc", "20%"),
                    createTableHeaderCell("Mô tả nghĩa", "30%")
                ]
            }),
            new TableRow({ children: [createTableCell("id", true), createTableCell("BIGINT"), createTableCell("PK, Auto Increment"), createTableCell("Khóa chính loại phòng")] }),
            new TableRow({ children: [createTableCell("name"), createTableCell("VARCHAR(100)"), createTableCell("UNIQUE, NOT NULL"), createTableCell("Tên loại phòng (VIP, Deluxe, Standard)")] }),
            new TableRow({ children: [createTableCell("price_per_hour"), createTableCell("DOUBLE"), createTableCell("NOT NULL"), createTableCell("Giá hát trên mỗi giờ (VND)")] })
        ]
    }));

    // --- 4.2.3. Bảng Rooms ---
    docChildren.push(new Paragraph({ text: "", spacing: { before: 120 } }));
    docChildren.push(createHeading3("4.2.3. Bảng Rooms (Danh mục Phòng hát)"));
    docChildren.push(new Table({
        width: { size: 100, type: WidthType.PERCENTAGE },
        rows: [
            new TableRow({
                children: [
                    createTableHeaderCell("Tên cột", "25%"),
                    createTableHeaderCell("Kiểu dữ liệu", "25%"),
                    createTableHeaderCell("Ràng buộc", "20%"),
                    createTableHeaderCell("Mô tả nghĩa", "30%")
                ]
            }),
            new TableRow({ children: [createTableCell("id", true), createTableCell("BIGINT"), createTableCell("PK, Auto Increment"), createTableCell("Khóa chính phòng hát")] }),
            new TableRow({ children: [createTableCell("name"), createTableCell("VARCHAR(100)"), createTableCell("NOT NULL"), createTableCell("Số phòng/Tên phòng (Room 101, VIP 01)")] }),
            new TableRow({ children: [createTableCell("room_type_id"), createTableCell("BIGINT"), createTableCell("FK (room_types)"), createTableCell("Liên kết tới loại phòng để lấy đơn giá")] }),
            new TableRow({ children: [createTableCell("branch_id"), createTableCell("BIGINT"), createTableCell("FK (branches)"), createTableCell("Liên kết tới chi nhánh sở hữu")] }),
            new TableRow({ children: [createTableCell("status"), createTableCell("VARCHAR(50)"), createTableCell("NOT NULL"), createTableCell("AVAILABLE, BOOKED, OCCUPIED, CLEANING")] })
        ]
    }));

    // --- 4.2.4. Bảng Bookings ---
    docChildren.push(new Paragraph({ text: "", spacing: { before: 120 } }));
    docChildren.push(createHeading3("4.2.4. Bảng Bookings (Ghi nhận Đặt phòng & Lịch check-in)"));
    docChildren.push(new Table({
        width: { size: 100, type: WidthType.PERCENTAGE },
        rows: [
            new TableRow({
                children: [
                    createTableHeaderCell("Tên cột", "25%"),
                    createTableHeaderCell("Kiểu dữ liệu", "25%"),
                    createTableHeaderCell("Ràng buộc", "20%"),
                    createTableHeaderCell("Mô tả nghĩa", "30%")
                ]
            }),
            new TableRow({ children: [createTableCell("id", true), createTableCell("BIGINT"), createTableCell("PK, Auto Increment"), createTableCell("Khóa chính phiên đặt phòng")] }),
            new TableRow({ children: [createTableCell("branch_id"), createTableCell("BIGINT"), createTableCell("FK (branches)"), createTableCell("Liên kết chi nhánh đặt")] }),
            new TableRow({ children: [createTableCell("room_id"), createTableCell("BIGINT"), createTableCell("FK (rooms)"), createTableCell("Liên kết phòng hát đặt")] }),
            new TableRow({ children: [createTableCell("customer_name"), createTableCell("VARCHAR(255)"), createTableCell("NOT NULL"), createTableCell("Tên khách hàng đặt")] }),
            new TableRow({ children: [createTableCell("customer_phone"), createTableCell("VARCHAR(20)"), createTableCell("NOT NULL"), createTableCell("Số điện thoại khách hàng")] }),
            new TableRow({ children: [createTableCell("booking_time"), createTableCell("TIMESTAMP"), createTableCell("NOT NULL"), createTableCell("Thời gian khách hẹn đến hát")] }),
            new TableRow({ children: [createTableCell("check_in_time"), createTableCell("TIMESTAMP"), createTableCell("NULLABLE"), createTableCell("Thời điểm check-in bắt đầu hát thực tế")] }),
            new TableRow({ children: [createTableCell("check_out_time"), createTableCell("TIMESTAMP"), createTableCell("NULLABLE"), createTableCell("Thời điểm check-out thanh toán thực tế")] }),
            new TableRow({ children: [createTableCell("status"), createTableCell("VARCHAR(50)"), createTableCell("NOT NULL"), createTableCell("PENDING, CONFIRMED, CHECKED_IN, COMPLETED, CANCELLED")] })
        ]
    }));

    // --- 4.2.5. Bảng ServiceItems ---
    docChildren.push(new Paragraph({ text: "", spacing: { before: 120 } }));
    docChildren.push(createHeading3("4.2.5. Bảng ServiceItems (Kho hàng & Đơn giá đồ ăn uống)"));
    docChildren.push(new Table({
        width: { size: 100, type: WidthType.PERCENTAGE },
        rows: [
            new TableRow({
                children: [
                    createTableHeaderCell("Tên cột", "25%"),
                    createTableHeaderCell("Kiểu dữ liệu", "25%"),
                    createTableHeaderCell("Ràng buộc", "20%"),
                    createTableHeaderCell("Mô tả nghĩa", "30%")
                ]
            }),
            new TableRow({ children: [createTableCell("id", true), createTableCell("BIGINT"), createTableCell("PK, Auto Increment"), createTableCell("Khóa chính mặt hàng")] }),
            new TableRow({ children: [createTableCell("name"), createTableCell("VARCHAR(255)"), createTableCell("UNIQUE, NOT NULL"), createTableCell("Tên mặt hàng nước uống/đồ ăn nhẹ")] }),
            new TableRow({ children: [createTableCell("price"), createTableCell("DOUBLE"), createTableCell("NOT NULL"), createTableCell("Đơn giá bán mặt hàng")] }),
            new TableRow({ children: [createTableCell("stock"), createTableCell("INTEGER"), createTableCell("NOT NULL"), createTableCell("Số lượng tồn kho hiện tại")] })
        ]
    }));

    // --- 4.2.6. Bảng Invoices ---
    docChildren.push(new Paragraph({ text: "", spacing: { before: 120 } }));
    docChildren.push(createHeading3("4.2.6. Bảng Invoices (Hóa đơn thanh toán checkout)"));
    docChildren.push(new Table({
        width: { size: 100, type: WidthType.PERCENTAGE },
        rows: [
            new TableRow({
                children: [
                    createTableHeaderCell("Tên cột", "25%"),
                    createTableHeaderCell("Kiểu dữ liệu", "25%"),
                    createTableHeaderCell("Ràng buộc", "20%"),
                    createTableHeaderCell("Mô tả nghĩa", "30%")
                ]
            }),
            new TableRow({ children: [createTableCell("id", true), createTableCell("BIGINT"), createTableCell("PK, Auto Increment"), createTableCell("Khóa chính hóa đơn")] }),
            new TableRow({ children: [createTableCell("booking_id"), createTableCell("BIGINT"), createTableCell("FK (bookings), UNIQUE"), createTableCell("Liên kết 1-1 với phiên đặt phòng check-out")] }),
            new TableRow({ children: [createTableCell("room_charge"), createTableCell("DOUBLE"), createTableCell("NOT NULL"), createTableCell("Tiền giờ hát (Giờ hát * Đơn giá giờ)")] }),
            new TableRow({ children: [createTableCell("service_charge"), createTableCell("DOUBLE"), createTableCell("NOT NULL"), createTableCell("Tiền dịch vụ đồ ăn uống gọi thêm")] }),
            new TableRow({ children: [createTableCell("total_amount"), createTableCell("DOUBLE"), createTableCell("NOT NULL"), createTableCell("Tổng số tiền phải thu (Giờ + Dịch vụ)")] }),
            new TableRow({ children: [createTableCell("payment_time"), createTableCell("TIMESTAMP"), createTableCell("NULLABLE"), createTableCell("Thời điểm ghi nhận thu tiền")] }),
            new TableRow({ children: [createTableCell("payment_method"), createTableCell("VARCHAR(50)"), createTableCell("NULLABLE"), createTableCell("CASH, CARD, TRANSFER")] }),
            new TableRow({ children: [createTableCell("status"), createTableCell("VARCHAR(50)"), createTableCell("NOT NULL"), createTableCell("UNPAID, PAID")] })
        ]
    }));

    docChildren.push(new Paragraph({ text: "", pageBreakBefore: true }));

    // --- 5. ĐẶC TẢ RESTFUL API ENDPOINTS ---
    docChildren.push(createHeading1("5. ĐẶC TẢ RESTFUL API ENDPOINTS (API SPECIFICATION)"));
    docChildren.push(createTextParagraph(
        "Dự án backend được xây dựng cung cấp các API giao thức RESTful chuẩn, hỗ trợ truyền thông tin Header 'X-User-Role' (giá trị: CUSTOMER, RECEPTIONIST, ADMIN) để kiểm soát quyền tác nhân sử dụng hệ thống."
    ));

    docChildren.push(createHeading2("5.1. Phân hệ Đặt phòng & Trạng thái phòng (Room Booking)"));
    
    // Booking API table
    const bookingApiRows = [
        new TableRow({
            children: [
                createTableHeaderCell("Method & Path", "35%"),
                createTableHeaderCell("Mô tả chức năng", "30%"),
                createTableHeaderCell("Quyền truy cập", "15%"),
                createTableHeaderCell("Request / Response Body", "20%")
            ]
        }),
        new TableRow({
            children: [
                createTableCell("POST /api/bookings", true),
                createTableCell("Tạo phiên đặt phòng trước online. Ghi nhận thông tin khách hàng và khóa phòng sang BOOKED."),
                createTableCell("CUSTOMER, RECEPTIONIST, ADMIN", false, AlignmentType.CENTER),
                createTableCell("Req: BookingRequest\nRes: Booking (JSON)")
            ]
        }),
        new TableRow({
            children: [
                createTableCell("POST /api/bookings/{id}/check-in", true),
                createTableCell("Xác nhận khách đến nhận phòng. Đánh dấu mốc thời gian bắt đầu tính giờ hát và đặt phòng sang OCCUPIED."),
                createTableCell("RECEPTIONIST, ADMIN", false, AlignmentType.CENTER),
                createTableCell("Req: None\nRes: Booking (JSON)")
            ]
        }),
        new TableRow({
            children: [
                createTableCell("POST /api/bookings/{id}/check-out", true),
                createTableCell("Dừng tính giờ hát của phòng. Tự động tính tiền phòng dựa trên làm tròn giờ và chi phí dịch vụ để tạo Invoice. Đổi phòng sang CLEANING."),
                createTableCell("RECEPTIONIST, ADMIN", false, AlignmentType.CENTER),
                createTableCell("Req: None\nRes: CheckOutResponse")
            ]
        }),
        new TableRow({
            children: [
                createTableCell("POST /api/bookings/{id}/pay", true),
                createTableCell("Xác nhận đã nhận tiền thanh toán hóa đơn. Đổi Invoice sang PAID và mở khóa phòng từ CLEANING về AVAILABLE."),
                createTableCell("RECEPTIONIST, ADMIN", false, AlignmentType.CENTER),
                createTableCell("Req: PaymentRequest\nRes: Invoice (JSON)")
            ]
        })
    ];

    docChildren.push(new Table({
        width: { size: 100, type: WidthType.PERCENTAGE },
        rows: bookingApiRows
    }));

    docChildren.push(new Paragraph({ text: "", spacing: { before: 120 } }));
    docChildren.push(createHeading2("5.2. Phân hệ POS Order & Dịch vụ (POS Service)"));
    
    // Order API table
    const orderApiRows = [
        new TableRow({
            children: [
                createTableHeaderCell("Method & Path", "35%"),
                createTableHeaderCell("Mô tả chức năng", "30%"),
                createTableHeaderCell("Quyền truy cập", "15%"),
                createTableHeaderCell("Request / Response Body", "20%")
            ]
        }),
        new TableRow({
            children: [
                createTableCell("POST /api/orders", true),
                createTableCell("Tạo đơn gọi đồ uống/đồ ăn mới cho phòng OCCUPIED. Tự động kiểm tra và trừ số lượng kho tương ứng."),
                createTableCell("RECEPTIONIST, ADMIN", false, AlignmentType.CENTER),
                createTableCell("Req: OrderRequest\nRes: ServiceOrder (JSON)")
            ]
        }),
        new TableRow({
            children: [
                createTableCell("POST /api/orders/{id}/deliver", true),
                createTableCell("Xác nhận đã giao đồ phục vụ thành công lên phòng hát của khách để chốt tiền mặt hàng."),
                createTableCell("RECEPTIONIST, ADMIN", false, AlignmentType.CENTER),
                createTableCell("Req: None\nRes: ServiceOrder")
            ]
        }),
        new TableRow({
            children: [
                createTableCell("POST /api/orders/{id}/cancel", true),
                createTableCell("Hủy đơn hàng chưa giao (PENDING). Tự động hoàn lại số lượng hàng hóa dịch vụ tương ứng về kho."),
                createTableCell("RECEPTIONIST, ADMIN", false, AlignmentType.CENTER),
                createTableCell("Req: None\nRes: ServiceOrder")
            ]
        }),
        new TableRow({
            children: [
                createTableCell("GET /api/orders/booking/{bookingId}", true),
                createTableCell("Lấy toàn bộ lịch sử danh sách đơn dịch vụ đã gọi của phiên hát phục vụ việc in ấn hóa đơn."),
                createTableCell("CUSTOMER, RECEPTIONIST, ADMIN", false, AlignmentType.CENTER),
                createTableCell("Req: None\nRes: List<ServiceOrder>")
            ]
        })
    ];

    docChildren.push(new Table({
        width: { size: 100, type: WidthType.PERCENTAGE },
        rows: orderApiRows
    }));

    docChildren.push(new Paragraph({ text: "", spacing: { before: 120 } }));
    docChildren.push(createHeading2("5.3. Phân hệ Quản lý & Báo cáo (Management & Billing)"));
    
    // Management API table
    const mgtApiRows = [
        new TableRow({
            children: [
                createTableHeaderCell("Method & Path", "35%"),
                createTableHeaderCell("Mô tả chức năng", "30%"),
                createTableHeaderCell("Quyền truy cập", "15%"),
                createTableHeaderCell("Request / Response Body", "20%")
            ]
        }),
        new TableRow({
            children: [
                createTableCell("POST /api/management/branches", true),
                createTableCell("Tạo mới thông tin chi nhánh karaoke chuỗi."),
                createTableCell("ADMIN", false, AlignmentType.CENTER),
                createTableCell("Req: Branch\nRes: Branch")
            ]
        }),
        new TableRow({
            children: [
                createTableCell("POST /api/management/room-types", true),
                createTableCell("Tạo loại phòng hát mới (Standard, VIP) kèm bảng giá."),
                createTableCell("ADMIN", false, AlignmentType.CENTER),
                createTableCell("Req: RoomType\nRes: RoomType")
            ]
        }),
        new TableRow({
            children: [
                createTableCell("POST /api/management/rooms", true),
                createTableCell("Thêm mới phòng hát vào chi nhánh cụ thể."),
                createTableCell("ADMIN", false, AlignmentType.CENTER),
                createTableCell("Req: RoomRequest\nRes: Room")
            ]
        }),
        new TableRow({
            children: [
                createTableCell("POST /api/management/service-items", true),
                createTableCell("Khai báo hàng hóa đồ ăn uống mới vào thực đơn."),
                createTableCell("ADMIN", false, AlignmentType.CENTER),
                createTableCell("Req: ServiceItem\nRes: ServiceItem")
            ]
        }),
        new TableRow({
            children: [
                createTableCell("POST /api/management/service-items/{id}/add-stock", true),
                createTableCell("Nhập thêm hàng hóa bổ sung số lượng tồn kho."),
                createTableCell("ADMIN", false, AlignmentType.CENTER),
                createTableCell("Req: StockRequest\nRes: ServiceItem")
            ]
        }),
        new TableRow({
            children: [
                createTableCell("GET /api/management/reports/summary", true),
                createTableCell("Xem báo cáo tài chính tài khóa chuỗi chi nhánh: tổng doanh thu, doanh thu giờ hát, doanh thu dịch vụ, tỷ lệ sử dụng phòng."),
                createTableCell("ADMIN", false, AlignmentType.CENTER),
                createTableCell("Req: None\nRes: Map (JSON)")
            ]
        })
    ];

    docChildren.push(new Table({
        width: { size: 100, type: WidthType.PERCENTAGE },
        rows: mgtApiRows
    }));

    docChildren.push(new Paragraph({ text: "", pageBreakBefore: true }));

    // --- 6. KẾ HOẠCH KIỂM THỬ VÀ KẾT QUẢ ---
    docChildren.push(createHeading1("6. KẾ HOẠCH KIỂM THỬ VÀ KẾT QUẢ (TESTING & RESULTS)"));
    docChildren.push(createHeading2("6.1. Quy trình Test Case tích hợp tự động"));
    docChildren.push(createTextParagraph(
        "Hệ thống đã được thiết lập quy trình kiểm thử tích hợp tự động đầu cuối (End-to-End integration testing) trong lớp Ss13ApplicationTests.java. Quy trình kiểm thử giả lập chính xác luồng hoạt động thực tế bao gồm:"
    ));
    docChildren.push(createBulletPoint("Bước 1: Khởi tạo cơ sở dữ liệu, nạp dữ liệu chi nhánh mẫu, thiết lập loại phòng VIP (200.000đ/giờ), thêm phòng VIP 99 trống (AVAILABLE), và nạp kho bia Tiger 50 chai."));
    docChildren.push(createBulletPoint("Bước 2: Khách hàng (CUSTOMER) tiến hành đặt phòng VIP 99 trống online thông qua API đặt phòng. Hệ thống xác nhận booking đặt phòng CONFIRMED, khóa phòng sang trạng thái BOOKED."));
    docChildren.push(createBulletPoint("Bước 3: Nhân viên (RECEPTIONIST) thực hiện check-in nhận phòng cho khách. Phòng chuyển sang OCCUPIED, đếm giờ."));
    docChildren.push(createBulletPoint("Bước 4: Phòng yêu cầu gọi đồ uống. Thu ngân đặt đơn (place order) 10 chai bia Tiger cho khách. Hệ thống xác nhận trừ kho còn 40 chai bia, đơn ở trạng thái chờ PENDING."));
    docChildren.push(createBulletPoint("Bước 5: Tiếp tân thực hiện giao đồ (deliver order), đổi trạng thái order sang DELIVERED để hệ thống ghi nhận tính tiền."));
    docChildren.push(createBulletPoint("Bước 6: Khách yêu cầu check-out. Nhân viên bấm check-out. Hệ thống dừng tính giờ hát, thực hiện tính toán phí giờ hát (áp dụng làm tròn 15 phút), tính tiền bia phục vụ (10 chai * 35.000đ = 350.000đ), tạo Invoice chưa thanh toán (UNPAID). Phòng chuyển sang trạng thái CLEANING."));
    docChildren.push(createBulletPoint("Bước 7: Khách thực hiện trả tiền mặt. Nhân viên gọi thanh toán hóa đơn. Invoice chuyển sang PAID. Hệ thống giải phóng phòng dọn dẹp CLEANING trở lại trạng thái khả dụng AVAILABLE."));
    docChildren.push(createBulletPoint("Bước 8: Quản trị viên (ADMIN) gọi báo cáo tổng quan. Hệ thống kiểm tra dữ liệu kết quả tổng doanh thu, doanh thu dịch vụ đồ ăn uống khớp chính xác."));
    docChildren.push(createBulletPoint("Bước 9: Giả lập trường hợp lỗi phân quyền, nếu khách hàng tự ý gọi API check-in của nhân viên, hệ thống sẽ trả về lỗi Bad Request và chặn truy cập."));

    docChildren.push(createHeading2("6.2. Kết quả kiểm thử hệ thống"));
    docChildren.push(createTextParagraph(
        "Quá trình chạy kiểm thử tự động thông qua Gradle wrapper được thực hiện thành công hoàn chỉnh:"
    ));

    // Gradle execution log block
    docChildren.push(new Table({
        width: { size: 100, type: WidthType.PERCENTAGE },
        rows: [
            new TableRow({
                children: [
                    new TableCell({
                        shading: { fill: "F2F2F2" },
                        children: [
                            new Paragraph({
                                children: [
                                    new TextRun({
                                        text: "> Task :compileJava UP-TO-DATE\n> Task :processResources UP-TO-DATE\n> Task :classes UP-TO-DATE\n> Task :compileTestJava\n> Task :testClasses\n> Task :test\n\nBUILD SUCCESSFUL in 25s\n4 actionable tasks: 2 executed, 2 up-to-date",
                                        font: "Courier New",
                                        size: 18
                                    })
                                ],
                                spacing: { before: 120, after: 120 }
                            })
                        ]
                    })
                ]
            })
        ]
    }));

    docChildren.push(new Paragraph({ text: "", spacing: { before: 120 } }));
    docChildren.push(createTextParagraph(
        "Kết quả kiểm thử cho thấy toàn bộ logic chuyển đổi trạng thái phòng hát, xuất trừ hàng tồn kho POS, nghiệp vụ tính tiền giờ hát làm tròn và kiểm soát phân quyền đều vận hành chính xác 100% theo đặc tả nghiệp vụ đề ra."
    ));

    // Create document sections
    const doc = new Document({
        sections: [{
            properties: {
                page: {
                    margin: {
                        top: 1440, // 1 inch
                        bottom: 1440,
                        left: 1440,
                        right: 1440
                    }
                }
            },
            headers: {
                default: new Header({
                    children: [
                        new Paragraph({
                            children: [
                                new TextRun({
                                    text: "Tài liệu Đặc tả Hệ thống SRS - Karaoke Booking & POS",
                                    size: 18,
                                    font: "Times New Roman",
                                    color: "7F7F7F"
                                })
                            ],
                            alignment: AlignmentType.RIGHT,
                            spacing: { after: 200 }
                        })
                    ]
                })
            },
            footers: {
                default: new Footer({
                    children: [
                        new Paragraph({
                            children: [
                                new TextRun({
                                    text: "Sinh viên thực hiện: Vũ Thư Trang - Lớp IT212_SS13 - Trang ",
                                    size: 18,
                                    font: "Times New Roman",
                                    color: "7F7F7F"
                                }),
                                PageNumber.CURRENT
                            ],
                            alignment: AlignmentType.CENTER
                        })
                    ]
                })
            },
            children: docChildren
        }]
    });

    console.log("Packing and writing DOCX document...");
    const buffer = await Packer.toBuffer(doc);
    const outputPath = path.join('d:', 'it212', 'ss13', 'System_Design_SRS.docx');
    fs.writeFileSync(outputPath, buffer);
    console.log(`Document generated successfully at: ${outputPath}`);
}

buildDocument().catch(err => {
    console.error("Error building document:", err);
    process.exit(1);
});
