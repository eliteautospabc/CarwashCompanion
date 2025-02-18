const WEATHER_API_KEY = "YOUR_API_KEY"; // Replace with actual API key
const WEATHER_API_BASE = "https://api.openweathermap.org/data/2.5";

export interface WeatherData {
  temperature: number;
  description: string;
  forecast: Array<{
    date: string;
    temperature: number;
    description: string;
  }>;
}

export async function getWeather(lat: number, lon: number): Promise<WeatherData> {
  const response = await fetch(
    `${WEATHER_API_BASE}/onecall?lat=${lat}&lon=${lon}&units=metric&appid=${WEATHER_API_KEY}`
  );
  
  if (!response.ok) {
    throw new Error("Failed to fetch weather data");
  }

  const data = await response.json();
  
  return {
    temperature: Math.round(data.current.temp),
    description: data.current.weather[0].description,
    forecast: data.daily.slice(1, 6).map((day: any) => ({
      date: new Date(day.dt * 1000).toLocaleDateString(),
      temperature: Math.round(day.temp.day),
      description: day.weather[0].description
    }))
  };
}
