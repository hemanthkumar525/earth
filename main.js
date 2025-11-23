// main.js
// These imports now correctly resolve thanks to the importmap in index.html
import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";

const WEATHER = "244258156706644c8108bb6483c24ff0"; 
// The radius of the earth sphere
const EARTH_RADIUS = 1; 

// --- SETUP ---
const canvas = document.getElementById("earthCanvas");
const weatherInfo = document.getElementById("weather-info");

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(45, window.innerWidth / window.innerHeight, 0.1, 1000);
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.setPixelRatio(window.devicePixelRatio); // Improve rendering quality

camera.position.set(0, 0, 3);

// Add Controls (This section enables dragging and zooming)
const controls = new OrbitControls(camera, renderer.domElement);
controls.minDistance = 1.5; // Limit zoom-in
controls.maxDistance = 10; // Limit zoom-out
controls.enableDamping = true; // Smooth movements
controls.dampingFactor = 0.05;

// --- EARTH SETUP ---
const textureLoader = new THREE.TextureLoader();

// Using local textures, assuming they are in a folder named 'earth' next to main.js
// NOTE: If your files are successfully loading, you may keep your original path `../earth/`
// If they are not loading, try changing the path to './earth/'
const TEXTURE_PATH = "../earth/"; 

const earthTexture = textureLoader.load("2k_earth_daymap.jpg");
const earthNormalMap = textureLoader.load("2k_earth_normal_map.jpg");
const earthSpecularMap = textureLoader.load("2k_earth_specular_map.jpg");

const earthGeometry = new THREE.SphereGeometry(EARTH_RADIUS, 64, 64);
const earthMaterial = new THREE.MeshPhongMaterial({
    map: earthTexture,
    normalMap: earthNormalMap,
    specularMap: earthSpecularMap, // Adds shine to water
    specular: new THREE.Color('grey'),
    shininess: 10
});

const earth = new THREE.Mesh(earthGeometry, earthMaterial);
scene.add(earth);

// --- LIGHTING & BACKGROUND ---
const ambientLight = new THREE.AmbientLight(0x333333); // Soft ambient light
scene.add(ambientLight);

const directionalLight = new THREE.DirectionalLight(0xffffff, 1.5); // Main light source (Sun)
directionalLight.position.set(5, 0, 5).normalize();
scene.add(directionalLight);

// Add a starry background
const starGeometry = new THREE.SphereGeometry(500, 32, 32);
const starMaterial = new THREE.MeshBasicMaterial({
    // Using a reliable external star map source
    map: textureLoader.load('https://cdn.esahubble.org/archives/images/screen/heic0602a.jpg'),
    side: THREE.BackSide,
    color: 0xeeeeee
});
const stars = new THREE.Mesh(starGeometry, starMaterial);
scene.add(stars);


// --- RAYCASTING & COORDINATE CONVERSION ---
const raycaster = new THREE.Raycaster();
const mouse = new THREE.Vector2();

/**
 * Converts a 3D point on the unit sphere back to Latitude and Longitude.
 * @param {THREE.Vector3} point The normalized point on the sphere surface.
 * @returns {{lat: number, lon: number}} Latitude and Longitude in degrees.
 */
function toLatLon(point) {
    const lat = Math.asin(point.y / EARTH_RADIUS) * (180 / Math.PI);
    
    // Calculate longitude using atan2(z, x) and adjust for the texture orientation
    // Three.js maps the prime meridian (0 lon) to the negative Z axis.
    const lon = Math.atan2(point.z, point.x) * (180 / Math.PI);
    
    // Adjust longitude to match common geospatial data: 0 lon usually runs through the middle of the texture.
    // The texture's 0 degree longitude is typically aligned with the -Z axis.
    return { lat, lon: lon + 90 };
}


function onClick(event) {
    // Calculate mouse position in normalized device coordinates (-1 to +1)
    mouse.x = (event.clientX / window.innerWidth) * 2 - 1;
    mouse.y = -(event.clientY / window.innerHeight) * 2 + 1;

    raycaster.setFromCamera(mouse, camera);
    const hit = raycaster.intersectObject(earth);

    if (hit.length > 0) {
        // Use the point from the raycast intersection
        const { lat, lon } = toLatLon(hit[0].point);
        fetchWeather(lat, lon);
    }
}


// --- WEATHER FETCHING ---
async function fetchWeather(lat, lon) {
    if (WEATHER.trim() === "") { // Check if the API key is empty
        weatherInfo.innerHTML = "<h3>Error: API Key Missing</h3>Please replace the placeholder API key in main.js with your actual key.";
        return;
    }
    
    // Display a loading message
    weatherInfo.innerHTML = "Loading weather...";

    try {
        // Construct the OpenWeatherMap URL
        const url = `https://api.openweathermap.org/data/2.5/weather?lat=${lat}&lon=${lon}&appid=${WEATHER}&units=metric`;

        const response = await fetch(url);
        const data = await response.json();

        if (data.cod !== 200) {
            weatherInfo.innerHTML = `<h3>Weather Error</h3>${data.message || "Weather data not available for this location."}`;
            return;
        }

        // Format and display the weather data
        weatherInfo.innerHTML = `
            
            <p><strong>Lat/Lon:</strong> ${lat.toFixed(2)}° / ${lon.toFixed(2)}°</p>
            <p><strong>Condition:</strong> ${data.weather[0].description} 
               <img src="https://openweathermap.org/img/wn/${data.weather[0].icon}.png" style="vertical-align: middle;" alt="Weather Icon"></p>
            <p><strong>Temperature:</strong> ${data.main.temp.toFixed(1)}°C (Feels like: ${data.main.feels_like.toFixed(1)}°C)</p>
            <p><strong>Humidity:</strong> ${data.main.humidity}%</p>
            <p><strong>Wind:</strong> ${data.wind.speed.toFixed(1)} m/s</p>
        `;
    } catch (error) {
        console.error("Error fetching weather:", error);
        weatherInfo.innerHTML = "<h3>Network Error</h3>Could not fetch weather data. Check your connection or API status.";
    }
}


// --- EVENT LISTENERS & RENDER LOOP ---
window.addEventListener("click", onClick);

function animate() {
    requestAnimationFrame(animate);
    
    // Rotate the Earth slowly
    earth.rotation.y += 0.0008; 
    
    // IMPORTANT: This line is what allows you to move the globe via mouse drag/zoom.
    controls.update(); 

    renderer.render(scene, camera);
}
animate();

window.addEventListener("resize", () => {
    // Update camera and renderer on window resize
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
});