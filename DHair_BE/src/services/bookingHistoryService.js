// Lịch sử của đúng khách hàng và hủy lịch có lý do; danh sách lý do dùng chung các giao diện.
const { bookingError } = require('./bookingAvailability');
const { formatReview } = require('./bookingReviewService');

const cancellationReasons = [
  'Bận việc đột xuất',
  'Muốn đổi ngày/giờ hẹn',
  'Muốn đổi chi nhánh hoặc stylist',
  'Đặt nhầm lịch',
  'Không còn nhu cầu',
  'Khác',
];

const historyInclude = {
  DANHGIA: true,
  CHINHANH: { select: { TENCHINHANH: true, DIACHI: true } },
  CHITIETLICHHEN: {
    include: {
      DICHVU: { select: { TENDV: true, THOIGIAN: true } },
      NHANVIEN: { select: { HOTEN: true } },
    },
    orderBy: { MADV: 'asc' },
  },
};

async function getCustomer(db, accountId) {
  if (typeof accountId !== 'string' || !accountId.trim())
    throw bookingError('Vui lòng đăng nhập lại.', 401);
  const customer = await db.kHACHHANG.findUnique({
    where: { MATK: accountId.trim() },
    select: { MAKH: true },
  });
  if (!customer) throw bookingError('Không tìm thấy thông tin khách hàng.', 403);
  return customer;
}

// Bản cũ chép cùng lý do vào mọi dòng dịch vụ. Chỉ nhận dạng các mẫu đã biết.
function normalizeCancellation(booking) {
  if (!['Đã huỷ', 'Đã hủy'].includes(booking.TRANGTHAI?.trim())) return booking;
  const details = booking.CHITIETLICHHEN;
  const reason = booking.LYDOHUY?.trim();
  const note = details[0]?.GHICHU?.trim();
  const legacy = note && (cancellationReasons.includes(note) || note.startsWith('Khác: ')) &&
    details.every((item) => item.GHICHU?.trim() === note) &&
    (!reason || reason === `Khách hủy: ${note}`.slice(0, 200));
  if (!legacy) return booking;
  return {
    ...booking,
    LYDOHUY: `Khách hủy: ${note}`,
    CHITIETLICHHEN: details.map((item) => ({ ...item, GHICHU: null })),
  };
}

function formatAppointment(rawBooking) {
  const booking = normalizeCancellation(rawBooking);
  const details = booking.CHITIETLICHHEN.map((detail) => ({
    id: detail.MADV.trim(),
    service: detail.DICHVU?.TENDV?.trim() || detail.MADV.trim(),
    stylist: detail.NHANVIEN?.HOTEN?.trim() || 'Chưa phân công',
    quantity: detail.SOLUONG ?? 1,
    duration: (detail.THOILUONG ?? detail.DICHVU?.THOIGIAN ?? 0) * (detail.SOLUONG ?? 1),
    // GIA_DUKIEN đã là giá của cả số lượng, không nhân thêm lần nữa.
    price: detail.GIA_DUKIEN ?? 0,
    note: detail.GHICHU?.trim() || '',
  }));
  let status = booking.TRANGTHAI?.trim() || 'Chưa xác định';
  if (status === 'Đã hủy') status = 'Đã huỷ';
  if (status === 'Đã hoàn thành') status = 'Hoàn thành';
  return {
    id: booking.MALICH.trim(),
    date: booking.NGAYHEN.toISOString().slice(0, 10),
    // MySQL TIME được Prisma trả dưới dạng Date UTC, không đổi thêm múi giờ.
    time: booking.GIOHEN.toISOString().slice(11, 16),
    status,
    cancellationReason: status === 'Đã huỷ' ? booking.LYDOHUY?.trim() || null : null,
    salon:
      booking.CHINHANH?.TENCHINHANH?.trim() || booking.MACHINHANH?.trim() || 'Chưa có chi nhánh',
    address: booking.CHINHANH?.DIACHI?.trim() || 'Chưa có địa chỉ',
    service: details.map((detail) => detail.service).join(', ') || 'Chưa có dịch vụ',
    duration: details.reduce((sum, detail) => sum + detail.duration, 0),
    price: details.reduce((sum, detail) => sum + detail.price, 0),
    details,
    review: booking.DANHGIA ? formatReview(booking.DANHGIA) : null,
  };
}

async function getHistory(db, accountId) {
  const customer = await getCustomer(db, accountId);
  const bookings = await db.lICHHEN.findMany({
    where: { MAKH: customer.MAKH },
    include: historyInclude,
    orderBy: [{ NGAYHEN: 'desc' }, { GIOHEN: 'desc' }, { MALICH: 'desc' }],
  });
  return { appointments: bookings.map(formatAppointment), cancellationReasons };
}

async function cancelBooking(db, accountId, bookingId, input) {
  if (typeof bookingId !== 'string' || !bookingId.trim() || bookingId.trim().length > 20) {
    throw bookingError('Mã lịch hẹn không hợp lệ.');
  }
  const reason = typeof input.reason === 'string' ? input.reason.trim() : '';
  if (!cancellationReasons.includes(reason)) throw bookingError('Vui lòng chọn lý do hủy hợp lệ.');
  const otherReason = typeof input.otherReason === 'string' ? input.otherReason.trim() : '';
  if (reason === 'Khác' && !otherReason) throw bookingError('Vui lòng nhập lý do hủy.');
  const note = reason === 'Khác' ? `Khác: ${otherReason}` : reason;
  if (note.length > 200) throw bookingError('Lý do hủy tối đa 200 ký tự.');
  const reasonWithSource = `Khách hủy: ${note}`;

  return db.$transaction(async (tx) => {
    const customer = await getCustomer(tx, accountId);
    const where = { MALICH: bookingId.trim(), MAKH: customer.MAKH };
    // Điều kiện nằm ngay trong UPDATE: lịch đổi trạng thái thì không được hủy.
    const updated = await tx.lICHHEN.updateMany({
      where: { ...where, TRANGTHAI: 'Đã đặt' },
      data: { TRANGTHAI: 'Đã huỷ', LYDOHUY: reasonWithSource.length <= 200 ? reasonWithSource : note },
    });
    if (updated.count !== 1) {
      const existing = await tx.lICHHEN.findFirst({ where, select: { MALICH: true } });
      if (!existing) throw bookingError('Không tìm thấy lịch hẹn của bạn.', 404);
      throw bookingError('Chỉ được hủy lịch ở trạng thái Đã đặt. Vui lòng tải lại danh sách.', 409);
    }
    const booking = await tx.lICHHEN.findFirst({ where, include: historyInclude });
    if (!booking?.CHITIETLICHHEN.length)
      throw bookingError('Lịch chưa có chi tiết dịch vụ. Vui lòng liên hệ salon.', 409);
    return formatAppointment(booking);
  });
}

module.exports = { getHistory, cancelBooking, formatAppointment, cancellationReasons, normalizeCancellation };
