import { type WeatherData, type WeatherForecast } from "../shared/weather";

export interface WeatherServiceConfig {
  apiKey?: string;
  location: {
    lat: number;
    lon: number;
  };
}

/**
 * Weather Service for Elite Auto Spa
 * Provides weather data integration with fallback to mock data
 */
export class WeatherService {
  private config: WeatherServiceConfig;
  private baseUrl = "https://api.openweathermap.org/data/2.5";

  constructor(config: WeatherServiceConfig) {
    this.config = config;
  }

  /**
   * Get current weather and forecast data
   */
  async getWeatherData(): Promise<WeatherData> {
    try {
      // If we have an API key, try to fetch real data
      if (this.config.apiKey) {
        return await this.fetchRealWeatherData();
      }
      
      // Fallback to mock data for demonstration
      return this.generateMockWeatherData();
    } catch (error) {
      console.error("Error fetching weather data:", error);
      // Always fallback to mock data if API fails
      return this.generateMockWeatherData();
    }
  }

  /**
   * Fetch real weather data from OpenWeatherMap API
   */
  private async fetchRealWeatherData(): Promise<WeatherData> {
    const { lat, lon } = this.config.location;
    
    // Fetch current weather
    const currentResponse = await fetch(
      `${this.baseUrl}/weather?lat=${lat}&lon=${lon}&appid=${this.config.apiKey}&units=metric`
    );
    
    if (!currentResponse.ok) {
      throw new Error(`Weather API error: ${currentResponse.status}`);
    }
    
    const currentData = await currentResponse.json();
    
    // Fetch 5-day forecast
    const forecastResponse = await fetch(
      `${this.baseUrl}/forecast?lat=${lat}&lon=${lon}&appid=${this.config.apiKey}&units=metric`
    );
    
    if (!forecastResponse.ok) {
      throw new Error(`Forecast API error: ${forecastResponse.status}`);
    }
    
    const forecastData = await forecastResponse.json();
    
    return this.transformApiData(currentData, forecastData);
  }

  /**
   * Transform OpenWeatherMap API data to our format
   */
  private transformApiData(currentData: any, forecastData: any): WeatherData {
    const current = {
      temp: Math.round(currentData.main.temp),
      feelsLike: Math.round(currentData.main.feels_like),
      humidity: currentData.main.humidity,
      windSpeed: Math.round(currentData.wind.speed * 3.6), // Convert m/s to km/h
      weather: this.mapWeatherCondition(currentData.weather[0].main),
      description: currentData.weather[0].description,
      icon: currentData.weather[0].icon,
    };

    // Process forecast (group by day, take midday readings)
    const forecast: WeatherForecast[] = [];
    const dailyData = new Map<string, any[]>();
    
    // Group forecast data by date
    forecastData.list.forEach((item: any) => {
      const date = item.dt_txt.split(' ')[0];
      if (!dailyData.has(date)) {
        dailyData.set(date, []);
      }
      dailyData.get(date)!.push(item);
    });

    // Convert to daily forecasts (skip today, take next 5 days)
    const dates = Array.from(dailyData.keys()).slice(1, 6);
    
    for (const date of dates) {
      const dayData = dailyData.get(date) || [];
      
      if (dayData.length === 0) continue;
      
      // Get midday data or closest available
      const middayData = dayData.find(d => d.dt_txt.includes('12:00:00')) || dayData[Math.floor(dayData.length / 2)];
      
      // Calculate min/max temperatures for the day
      const temps = dayData.map(d => d.main.temp);
      const precipitations = dayData.map(d => d.rain?.['3h'] || 0);
      
      forecast.push({
        date,
        temp: {
          min: Math.round(Math.min(...temps)),
          max: Math.round(Math.max(...temps)),
        },
        weather: this.mapWeatherCondition(middayData.weather[0].main),
        description: middayData.weather[0].description,
        icon: middayData.weather[0].icon,
        precipitation: Math.max(...precipitations),
        windSpeed: Math.round(middayData.wind.speed * 3.6),
        humidity: middayData.main.humidity,
      });
    }

    return { current, forecast };
  }

  /**
   * Map OpenWeatherMap conditions to our simplified format
   */
  private mapWeatherCondition(condition: string): string {
    const mapping: { [key: string]: string } = {
      'Clear': 'Clear',
      'Clouds': 'Cloudy',
      'Rain': 'Rain',
      'Drizzle': 'Rain',
      'Thunderstorm': 'Storm',
      'Snow': 'Snow',
      'Mist': 'Mist',
      'Fog': 'Fog',
      'Haze': 'Hazy',
    };
    
    return mapping[condition] || condition;
  }

  /**
   * Generate realistic mock weather data for demonstration
   */
  private generateMockWeatherData(): WeatherData {
    const conditions = ['Clear', 'Cloudy', 'Rain', 'Snow'];
    const baseTemp = 8; // Average temperature for Delta, BC in spring
    
    // Generate current weather
    const current = {
      temp: baseTemp + Math.round((Math.random() - 0.5) * 16),
      feelsLike: baseTemp + Math.round((Math.random() - 0.5) * 20),
      humidity: 60 + Math.round(Math.random() * 30),
      windSpeed: Math.round(Math.random() * 25),
      weather: conditions[Math.floor(Math.random() * conditions.length)],
      description: this.getWeatherDescription(),
      icon: '01d',
    };
    
    // Generate 5-day forecast
    const forecast: WeatherForecast[] = [];
    
    for (let i = 1; i <= 5; i++) {
      const date = new Date();
      date.setDate(date.getDate() + i);
      
      const dayTemp = baseTemp + Math.round((Math.random() - 0.5) * 20);
      const weather = conditions[Math.floor(Math.random() * conditions.length)];
      
      forecast.push({
        date: date.toISOString().split('T')[0],
        temp: {
          min: dayTemp - Math.round(Math.random() * 8),
          max: dayTemp + Math.round(Math.random() * 8),
        },
        weather,
        description: this.getWeatherDescription(weather),
        icon: this.getWeatherIcon(weather),
        precipitation: weather === 'Rain' ? Math.round(Math.random() * 10) : 0,
        windSpeed: Math.round(Math.random() * 20),
        humidity: 50 + Math.round(Math.random() * 40),
      });
    }

    return { current, forecast };
  }

  private getWeatherDescription(condition?: string): string {
    const descriptions = {
      Clear: 'clear sky',
      Cloudy: 'scattered clouds', 
      Rain: 'light rain',
      Snow: 'light snow',
    };
    
    if (!condition) {
      const keys = Object.keys(descriptions);
      condition = keys[Math.floor(Math.random() * keys.length)];
    }
    
    return descriptions[condition as keyof typeof descriptions] || 'partly cloudy';
  }

  private getWeatherIcon(condition: string): string {
    const icons = {
      Clear: '01d',
      Cloudy: '03d',
      Rain: '09d',
      Snow: '13d',
    };
    
    return icons[condition as keyof typeof icons] || '02d';
  }
}

// Default weather service instance
export const weatherService = new WeatherService({
  location: {
    lat: 49.0851, // Delta, BC coordinates
    lon: -122.8968,
  },
  apiKey: process.env.OPENWEATHER_API_KEY,
});