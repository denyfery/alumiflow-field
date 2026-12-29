import type {MobileProduct} from '@/types/api';
export function measurementArea(product:MobileProduct|null,values:Record<string,string>,quantity:string):number|null{
 if(product?.calculation_type!=='area')return null;
 const number=(role:string)=>{const field=product.measurement_schema.find(f=>f.role===role);if(!field)return null;const raw=values[field.key];if(!raw?.trim())return null;const value=Number(raw.replace(',','.'));if(!Number.isFinite(value)||value<=0)return null;const unit=(field.unit??'cm').toLowerCase();return value/(unit==='mm'?1000:unit==='cm'?100:1)};
 const w=number('width'),h=number('height'),q=Number(quantity);return w!==null&&h!==null&&Number.isInteger(q)&&q>0?Math.round(w*h*q*1000)/1000:null;
}
