import { useQuery } from "@tanstack/react-query";
import { getWeather, type WeatherData } from "@/lib/weather";

export function useWeather() {
  // Delta, BC coordinates
  const lat = 49.0851;
  const lon = -122.8968;

  return useQuery<WeatherData, Error>({
    queryKey: ["/api/weather", lat, lon],
    queryFn: async () => getWeather(lat, lon),
    refetchInterval: 1000 * 60 * 30, // Refetch every 30 minutes
  });
}
