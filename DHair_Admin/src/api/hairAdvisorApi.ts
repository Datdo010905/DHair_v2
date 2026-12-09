import axios from 'axios';
import axiosClient from './axiosClient';
import type { DichVu } from './dichvuApi';

export type AdvisorMessage = { role: 'user' | 'assistant'; text: string };
export type AdvisorService = Pick<DichVu, 'MADV' | 'TENDV' | 'GIADV' | 'THOIGIAN'> & {
  HINH: string | null;
};

function withServiceImage(service: AdvisorService): AdvisorService {
  return {
    ...service,
    HINH: service.HINH?.startsWith('/img/product/')
      ? axiosClient.getUri({ url: service.HINH })
      : service.HINH,
  };
}

export async function getPopularServices(signal: AbortSignal): Promise<AdvisorService[]> {
  const response = await axiosClient.get('/api/dichvu/popular', { signal, timeout: 10000 });
  return response.data.data.map(withServiceImage);
}

export async function getHairAdvice(
  messages: AdvisorMessage[],
  signal: AbortSignal,
): Promise<{ reply: string; services: AdvisorService[] }> {
  try {
    const response = await axiosClient.post(
      '/api/hair-advisor/chat',
      { messages },
      { signal, timeout: 35000 },
    );
    const reply = response.data?.data?.reply;
    if (typeof reply !== 'string' || !reply.trim())
      throw new Error('Chưa nhận được câu trả lời. Vui lòng thử lại.');
    const services: AdvisorService[] = response.data.data.services ?? [];
    return {
      reply,
      services: services.map(withServiceImage),
    };
  } catch (error) {
    if (axios.isCancel(error)) throw error;
    if (axios.isAxiosError(error)) {
      const message = error.response?.data?.message;
      throw new Error(
        typeof message === 'string'
          ? message
          : 'Không thể kết nối trợ lý. Vui lòng kiểm tra kết nối và thử lại.',
      );
    }
    throw error;
  }
}
