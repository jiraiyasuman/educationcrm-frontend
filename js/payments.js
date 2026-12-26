import {request} from './api.js';
export const paymentPath='/student/payments';
let scriptPromise;
function loadCheckout(){
  if(typeof window.Razorpay==='function')return Promise.resolve(window.Razorpay);
  if(!scriptPromise){
    scriptPromise=new Promise((resolve,reject)=>{
      const s=document.createElement('script');
      s.src='https://checkout.razorpay.com/v1/checkout.js';
      s.async=true;
      s.onload=()=>typeof window.Razorpay==='function'?resolve(window.Razorpay):reject(new Error('Razorpay Checkout is unavailable.'));
      s.onerror=()=>reject(new Error('Unable to load Razorpay Checkout. Please try again.'));
      document.head.append(s);
    }).catch(e=>{scriptPromise=null;throw e;});
  }
  return scriptPromise;
}
export const createCheckout=courseId=>request(paymentPath+'/checkout',{method:'POST',body:{courseId},timeoutMs:45000});
export const verifyCheckout=(checkoutId,data)=>request(paymentPath+'/verify',{method:'POST',body:{
  checkoutId,razorpayOrderId:data.razorpay_order_id,razorpayPaymentId:data.razorpay_payment_id,razorpaySignature:data.razorpay_signature
},timeoutMs:45000});
export const checkPayment=checkoutId=>request(paymentPath+'/'+encodeURIComponent(checkoutId)+'/status',{method:'POST',timeoutMs:45000});
export function paymentNotice(result){
  switch(result?.status){
    case 'CONFIRMED':return {kind:'success',message:'Course purchased. Open My courses or My orders.'};
    case 'PROCESSING':return {kind:'info',message:'Payment is processing. Do not pay again. Use Check payment status or return to the catalog.'};
    case 'REVIEW':return {kind:'danger',message:'Payment requires support review. Do not pay again.'};
    default:return {kind:'info',message:'Payment has not been confirmed. Resume checkout using the same course.'};
  }
}
// Never trust the success callback until the backend confirms a captured payment.
export async function openPayment(intent,onResult,onError){
  const Razorpay=await loadCheckout();
  let checking=false;
  const showStatus=async()=>{
    try{onResult(await checkPayment(intent.checkoutId));}
    catch(e){onError(e);}
  };
  const checkout=new Razorpay({
    key:intent.keyId,order_id:intent.orderId,amount:intent.amount,currency:intent.currency,
    name:'EDLaunch Global',description:intent.courseName,theme:{color:'#28559E'},
    handler:async data=>{
      checking=true;
      try{onResult(await verifyCheckout(intent.checkoutId,data));}
      catch(e){onError(e);}
    },
    modal:{ondismiss:()=>{if(!checking)void showStatus();}}
  });
  checkout.on('payment.failed',()=>{onResult({...intent,status:'PENDING',message:'Payment attempt failed. Retry in Checkout or close it and resume later.'});});
  checkout.open();
}
