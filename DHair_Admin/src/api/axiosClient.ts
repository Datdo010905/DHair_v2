import axios from 'axios';

const baseURL = process.env.REACT_APP_API_URL?.trim() ||
  (process.env.NODE_ENV === 'production' ? undefined : 'http://localhost:5000');
if (!baseURL) {
  throw new Error('Missing REACT_APP_API_URL');
}

const axiosClient = axios.create({
  baseURL,
  headers: {
    'Content-Type': 'application/json',
  },
});

axiosClient.interceptors.request.use(
  (config) => {
    const token = localStorage.getItem('token');

    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => {
    return Promise.reject(error);
  },
);

axiosClient.interceptors.response.use(
  (response) => {
    return response;
  },
  (error) => {
    if (error.response && error.response.status === 401) {
      console.error('Token hết hạn hoặc không hợp lệ!');
      localStorage.removeItem('token');
      localStorage.removeItem('phanquyen');
      localStorage.removeItem('username');
      localStorage.removeItem('tenkhach');
    }
    return Promise.reject(error);
  },
);

export default axiosClient;
