import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { toast } from 'react-toastify';
import dichVuApi, { DichVu } from '../../api/dichvuApi';

const previewCount = 4;
const priceFormatter = new Intl.NumberFormat('vi-VN');

function ServiceList({ id, services }: { id: string; services: DichVu[] }) {
  const [expanded, setExpanded] = useState(false);
  const visibleServices = expanded ? services : services.slice(0, previewCount);

  return (
    <>
      <div className="row" id={id}>
        {visibleServices.map((item) => (
          <div className="col-s-6 col-m-4 col-x-3" key={item.MADV}>
            <div className="item">
              <img className="pic_item" title={item.TENDV} src={item.HINH} alt={item.TENDV} />
              <Link className="product-name" to={`/dichvuchitiet/${item.MADV}`}>
                {item.TENDV}
              </Link>
              <span className="giamgia">{item.THOIGIAN} phút</span>
              <div className="gia">
                <span className="product-price">{priceFormatter.format(item.GIADV)} VNĐ</span>
              </div>
            </div>
          </div>
        ))}
      </div>
      {services.length > previewCount && (
        <button
          type="button"
          className="service-list-toggle"
          aria-controls={id}
          aria-expanded={expanded}
          onClick={() => setExpanded((current) => !current)}
        >
          {expanded ? 'Thu gọn' : `Xem thêm ${services.length - previewCount} dịch vụ`}
        </button>
      )}
    </>
  );
}

const HairAndSkincare = () => {
  const [dichVuList, setDichVuList] = useState<DichVu[]>([]);
  const [dichVuCSDList, setDichVuCSDList] = useState<DichVu[]>([]);
  //up data từ api lên bảng
  const fetchDichVu = async () => {
    try {
      const [resToc, resCSD] = await Promise.all([
        dichVuApi.getAllClient(),
        dichVuApi.getAllCSDClient(),
      ]);
      setDichVuList(resToc.data.data);
      setDichVuCSDList(resCSD.data.data);
    } catch (err) {
      toast.error('Không thể tải dữ liệu từ máy chủ.');
    }
  };
  // Tải dữ liệu khi component mount
  useEffect(() => {
    fetchDichVu();
  }, []);
  return (
    <>
      <h2 id="1" className="product-title">
        <i className="fa-solid fa-scissors"></i> DỊCH VỤ TÓC
      </h2>
      <ServiceList id="ds-dichvu" services={dichVuList} />

      <h2 id="2" className="product-title">
        <i className="fa-solid fa-spa"></i> THƯ GIÃN VÀ CHĂM SÓC DA
      </h2>
      <ServiceList id="ds-chamsoc" services={dichVuCSDList} />
    </>
  );
};

export default HairAndSkincare;
