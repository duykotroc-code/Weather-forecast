const API_KEY = 'f21f870420f959b454bfbf6f7a91fb4a';
const WEATHER_URL = 'https://api.openweathermap.org/data/2.5/weather';
const FORECAST_URL = 'https://api.openweathermap.org/data/2.5/forecast';
let weatherChartInstance = null;

const searchForm = document.getElementById('searchForm');
const cityInput = document.getElementById('cityInput');
const locationBtn = document.getElementById('locationBtn');
const loadingEl = document.getElementById('loading');
const errorAlert = document.getElementById('errorAlert');
const weatherResult = document.getElementById('weatherResult');

const cityNameEl = document.getElementById('cityName');
const weatherDescEl = document.getElementById('weatherDesc');
const weatherIconEl = document.getElementById('weatherIcon');
const temperatureEl = document.getElementById('temperature');
const feelsLikeEl = document.getElementById('feelsLike');
const humidityEl = document.getElementById('humidity');
const windSpeedEl = document.getElementById('windSpeed');
const rainAmountEl = document.getElementById('rainAmount');

function setLoading(isLoading) {
    loadingEl.classList.toggle('d-none', !isLoading);
}

function showError(message) {
    errorAlert.textContent = message;
    errorAlert.classList.remove('d-none');
    weatherResult.classList.add('d-none');
}

function clearError() {
    errorAlert.classList.add('d-none');
    errorAlert.textContent = '';
}

function renderWeather(data) {
    clearError();
    cityNameEl.textContent = `${data.name}, ${data.sys.country}`;
    weatherDescEl.textContent = data.weather[0].description;
    weatherIconEl.src = `https://openweathermap.org/img/wn/${data.weather[0].icon}@2x.png`;
    weatherIconEl.alt = data.weather[0].description;
    temperatureEl.textContent = `${Math.round(data.main.temp)}°C`;
    feelsLikeEl.textContent = `${Math.round(data.main.feels_like)}°C`;
    humidityEl.textContent = `${data.main.humidity}%`;
    windSpeedEl.textContent = `${data.wind.speed} m/s`;
    const currentRain = data.rain ? (data.rain['1h'] ?? data.rain['3h'] ?? 0) : 0;
    rainAmountEl.textContent = `${currentRain} mm`;
    weatherResult.classList.remove('d-none');
}

function renderMonthlyChart(daily) {
    const monthlyStats = {};

    daily.time.forEach((dateStr, idx) => {
        const [year, month] = dateStr.split('-');
        const key = `${year}-${month}`;
        if (!monthlyStats[key]) {
            monthlyStats[key] = { tempSum: 0, tempCount: 0, rainSum: 0, label: `T${Number(month)}/${year.slice(2)}` };
        }
        const temp = daily.temperature_2m_mean[idx];
        const rain = daily.precipitation_sum[idx];
        if (temp !== null && temp !== undefined) {
            monthlyStats[key].tempSum += temp;
            monthlyStats[key].tempCount += 1;
        }
        if (rain !== null && rain !== undefined) {
            monthlyStats[key].rainSum += rain;
        }
    });

    const entries = Object.values(monthlyStats).slice(-12);
    const labels = entries.map((m) => m.label);
    const temps = entries.map((m) => (m.tempCount ? Math.round(m.tempSum / m.tempCount) : 0));
    const rains = entries.map((m) => Math.round(m.rainSum * 10) / 10);

    const ctx = document.getElementById('weatherChart').getContext('2d');
    if (weatherChartInstance) {
        weatherChartInstance.destroy();
    }

    weatherChartInstance = new Chart(ctx, {
        data: {
            labels,
            datasets: [
                {
                    type: 'line',
                    label: 'Nhiệt độ (°C)',
                    data: temps,
                    borderColor: '#ff2e2e',
                    backgroundColor: '#ff2e2e',
                    borderWidth: 2.5,
                    pointRadius: 3.5,
                    pointBackgroundColor: '#ff2e2e',
                    tension: 0,
                    yAxisID: 'y',
                    order: 1,
                },
                {
                    type: 'bar',
                    label: 'Lượng mưa (mm)',
                    data: rains,
                    backgroundColor: '#00bfff',
                    borderColor: '#00bfff',
                    borderWidth: 1,
                    borderRadius: 4,
                    minBarLength: 6,
                    yAxisID: 'y1',
                    order: 2,
                },
            ],
        },
        options: {
            responsive: true,
            interaction: {
                mode: 'index',
                intersect: false,
            },
            plugins: {
                legend: {
                    display: true,
                    position: 'bottom',
                    labels: {
                        color: '#cbd5e1',
                        usePointStyle: true,
                        padding: 16,
                    },
                },
            },
            scales: {
                x: {
                    ticks: { color: '#94a3b8' },
                    grid: { color: 'rgba(255, 255, 255, 0.06)' },
                },
                y: {
                    type: 'linear',
                    position: 'left',
                    ticks: {
                        color: '#ff6b6b',
                        callback: (value) => `${value}°C`,
                    },
                    grid: { color: 'rgba(255, 255, 255, 0.06)' },
                },
                y1: {
                    type: 'linear',
                    position: 'right',
                    beginAtZero: true,
                    suggestedMax: 5,
                    ticks: {
                        color: '#38bdf8',
                        callback: (value) => `${value} mm`,
                    },
                    grid: {
                        drawOnChartArea: false,
                    },
                },
            },
        },
    });
}

async function fetchMonthlyClimate(lat, lon) {
    const endDate = new Date();
    endDate.setDate(endDate.getDate() - 1);
    const startDate = new Date(endDate);
    startDate.setFullYear(startDate.getFullYear() - 1);

    const formatDate = (d) => d.toISOString().split('T')[0];
    const url = `https://archive-api.open-meteo.com/v1/archive?latitude=${lat}&longitude=${lon}&start_date=${formatDate(startDate)}&end_date=${formatDate(endDate)}&daily=temperature_2m_mean,precipitation_sum&timezone=auto`;

    const res = await fetch(url);
    const data = await res.json();
    if (!res.ok || !data.daily) {
        throw new Error('Không thể lấy dữ liệu lượng mưa hằng tháng.');
    }
    return data.daily;
}

async function fetchWeather(queryParams) {
    setLoading(true);
    clearError();
    try {
        const weatherUrl = `${WEATHER_URL}?${queryParams}&appid=${API_KEY}&units=metric&lang=vi`;
        const weatherRes = await fetch(weatherUrl);
        const weatherData = await weatherRes.json();

        if (!weatherRes.ok) {
            throw new Error(weatherData.message || 'Không thể lấy dữ liệu thời tiết.');
        }

        renderWeather(weatherData);

        const { lat, lon } = weatherData.coord;
        const monthlyDaily = await fetchMonthlyClimate(lat, lon);
        renderMonthlyChart(monthlyDaily);
    } catch (error) {
        showError(`Lỗi: ${error.message}`);
    } finally {
        setLoading(false);
    }
}

searchForm.addEventListener('submit', (event) => {
    event.preventDefault();
    const city = cityInput.value.trim();
    if (!city) {
        showError('Vui lòng nhập tên thành phố.');
        return;
    }

    fetchWeather(`q=${encodeURIComponent(city)}`);
});

locationBtn.addEventListener('click', () => {
    if (!navigator.geolocation) {
        showError('Trình duyệt của bạn không hỗ trợ định vị.');
        return;
    }

    setLoading(true);
    clearError();

    navigator.geolocation.getCurrentPosition(
        (position) => {
            const { latitude, longitude } = position.coords;
            fetchWeather(`lat=${latitude}&lon=${longitude}`);
        },
        (error) => {
            setLoading(false);
            if (error.code === error.PERMISSION_DENIED) {
                showError('Bạn đã từ chối quyền truy cập vị trí.');
            } else {
                showError('Không thể lấy vị trí hiện tại của bạn.');
            }
        }
    );
});