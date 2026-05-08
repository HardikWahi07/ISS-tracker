import { NextResponse } from 'next/server';

export async function GET() {
  try {
    const res = await fetch("http://api.open-notify.org/iss-now.json", { cache: 'no-store' });
    const data = await res.json();
    return NextResponse.json(data);
  } catch (error) {
    return NextResponse.json({ message: 'fail' }, { status: 500 });
  }
}
