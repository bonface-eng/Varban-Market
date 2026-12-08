import { NextRequest, NextResponse } from "next/server";
import { AuthError, verifyAdmin } from "@/app/lib/server/verify-admin";
import { getAdminFirestore } from "@/app/lib/server/firebase-admin";
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export async function POST(req: NextRequest) {
  try {
    const admin = await verifyAdmin(req);
    const body = await req.json().catch(() => null);
    const uid = String(body?.uid || ""), transactionId = String(body?.transactionId || ""), action = String(body?.action || "");
    if (!/^[A-Za-z0-9_-]{1,128}$/.test(uid) || !/^[A-Za-z0-9_-]{1,128}$/.test(transactionId) || !["approve","reject"].includes(action)) return NextResponse.json({error:"A valid withdrawal and review decision are required."},{status:400});
    const db=getAdminFirestore(), userRef=db.doc(`users/${uid}`), paymentRef=userRef.collection("transactions").doc(transactionId);
    await db.runTransaction(async tx=>{
      const [ps,us]=await Promise.all([tx.get(paymentRef),tx.get(userRef)]);
      if(!ps.exists||!us.exists) throw new Error("WITHDRAWAL_NOT_FOUND");
      const p=ps.data()||{};
      if(!["Withdrawal","Crypto Withdrawal"].includes(String(p.type))||p.status!=="Pending Verification"||p.payoutState!=="AWAITING_ADMIN_APPROVAL") throw new Error("WITHDRAWAL_NOT_REVIEWABLE");
      const amount = Number(p.amount);
      if (!Number.isFinite(amount) || amount <= 0) throw new Error("WITHDRAWAL_AMOUNT_INVALID");
      const now=Date.now();
      if(action==="approve") tx.update(paymentRef,{status:"Approved",payoutState:"APPROVED_AWAITING_DISPATCH",approvedBy:admin.uid,approvedByEmail:admin.email,approvedAt:now,updatedAt:now});
      else if (action === "reject") { const balance=Number(us.data()?.balance||0); if(!Number.isFinite(balance)||balance<0) throw new Error("WITHDRAWAL_BALANCE_INVALID");
        tx.update(userRef,{balance:Math.round((balance+amount)*100)/100,withdrawalPendingId:null,balanceUpdatedAt:now});
        tx.update(paymentRef,{status:"Rejected",payoutState:"REFUNDED",payoutRefunded:true,rejectedBy:admin.uid,rejectedByEmail:admin.email,rejectedAt:now,updatedAt:now}); }
      tx.create(db.collection("adminLogs").doc(),{category:"payout",timestamp:new Date(now),adminEmail:admin.email,adminUid:admin.uid,actionType:action==="approve"?"WITHDRAWAL_APPROVED_AWAITING_DISPATCH":"WITHDRAWAL_REJECTED_REFUNDED",targetUser:uid,details:{transactionId,amount},status:"success"});
    });
    return NextResponse.json({ok:true,status:action==="approve"?"Approved":"Rejected"});
  } catch(error) {
    if(error instanceof AuthError)return NextResponse.json({error:error.message},{status:error.status});
    if(error instanceof Error&&error.message==="WITHDRAWAL_NOT_FOUND")return NextResponse.json({error:"Withdrawal not found."},{status:404});
    if(error instanceof Error&&error.message==="WITHDRAWAL_NOT_REVIEWABLE")return NextResponse.json({error:"This withdrawal is no longer awaiting an administrator review decision."},{status:409});
    if(error instanceof Error&&error.message==="WITHDRAWAL_AMOUNT_INVALID")return NextResponse.json({error:"Reserved withdrawal amount is invalid; no balance was changed."},{status:422});
    if(error instanceof Error&&error.message==="WITHDRAWAL_BALANCE_INVALID")return NextResponse.json({error:"Wallet balance is invalid; no refund was applied."},{status:422});
    console.error("[Admin withdrawal review]",error); return NextResponse.json({error:"Withdrawal review failed. No payout was initiated."},{status:503});
  }
}