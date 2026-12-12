import { useCartStore, selectCartCount, selectCartTotal } from '../src/store/useCartStore';

const earbuds = { id: 1, title: 'Wireless Earbuds', price: 1499 };
const watch = { id: 2, title: 'Smart Watch', price: 2999 };

describe('useCartStore', () => {
  beforeEach(() => useCartStore.getState().clearCart());

  it('adds items and increases quantity for repeats', () => {
    const { addItem } = useCartStore.getState();
    addItem(earbuds);
    addItem(earbuds);
    addItem(watch);
    const state = useCartStore.getState();
    expect(selectCartCount(state)).toBe(3);
    expect(selectCartTotal(state)).toBe(1499 * 2 + 2999);
  });

  it('removes an item', () => {
    useCartStore.getState().addItem(watch);
    useCartStore.getState().removeItem(watch.id);
    expect(useCartStore.getState().items).toEqual([]);
  });
});
