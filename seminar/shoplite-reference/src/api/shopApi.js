import api from './client';

export const loginRequest = async (email, password) => {
  const { data } = await api.get('/users', { params: { email, password } });
  if (data.length === 0) throw new Error('Invalid email or password');
  const { password: _password, ...user } = data[0];
  return { user, token: `demo-token-${user.id}` };
};

export const fetchMetrics = async () => (await api.get('/metrics')).data;

export const fetchProducts = async () => (await api.get('/products')).data;

export const createProduct = async (product) => (await api.post('/products', product)).data;

export const replaceProduct = async (product) => (await api.put(`/products/${product.id}`, product)).data;

export const deleteProduct = async (id) => {
  await api.delete(`/products/${id}`);
};
