const regional = {
  US:'USD', NG:'NGN', GB:'GBP', GH:'GHS', KE:'KES', ZA:'ZAR', CA:'CAD',
  AU:'AUD', IN:'INR', JP:'JPY', KW:'KWD', BH:'BHD', CH:'CHF', BR:'BRL',
  AE:'AED', SG:'SGD', CN:'CNY', MX:'MXN',
};
export function suggestedCurrency({locale,timeZone}=Intl.DateTimeFormat().resolvedOptions()) {
  const region=new Intl.Locale(locale).region;
  if(timeZone==='Africa/Lagos') return regional.NG;
  if('AT BE CY DE EE ES FI FR GR HR IE IT LT LU LV MT NL PT SI SK'.split(' ').includes(region)) return 'EUR';
  return regional[region] || regional.US;
}
