export const fundStyle: Record<string, { label: string; color: string }> = {
  personal: { label: 'Pessoal', color: '#1257c9' }, business: { label: 'Negócios', color: '#0a8a4c' },
  savings: { label: 'Poupança', color: '#f5a800' }, charity: { label: 'Caridade', color: '#7b4fc4' },
};
export const order = Object.keys(fundStyle);
