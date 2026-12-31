-- Chot thoi luong hien tai cho lich cu, chi dien cot dang NULL.
-- Khong suy dien gio den/bat dau/ket thuc thuc te cua du lieu cu.
UPDATE chitietlichhen ct
JOIN dichvu dv ON dv.MADV = ct.MADV
SET ct.THOILUONG = dv.THOIGIAN
WHERE ct.THOILUONG IS NULL;
