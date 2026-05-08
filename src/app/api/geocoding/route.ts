import { NextResponse } from 'next/server';

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const lat = searchParams.get('lat');
  const lon = searchParams.get('lon');

  if (!lat || !lon) {
    return NextResponse.json({ message: 'Missing coordinates' }, { status: 400 });
  }

  try {
    // Nominatim requires a User-Agent
    const response = await fetch(
      `https://nominatim.openstreetmap.org/reverse?format=json&lat=${lat}&lon=${lon}&zoom=10&addressdetails=1`,
      {
        headers: {
          'User-Agent': 'AstroDash-ISS-Tracker/1.0 (contact: your-email@example.com)'
        }
      }
    );
    
    const data = await response.json();
    
    if (data && data.display_name) {
      return NextResponse.json({ display_name: data.display_name });
    } else {
      // Fallback for ocean locations
      return NextResponse.json({ display_name: "Over open ocean" });
    }
  } catch (error) {
    console.error("Geocoding error:", error);
    return NextResponse.json({ message: 'Geocoding failed', display_name: "Data relay interrupted" }, { status: 500 });
  }
}
