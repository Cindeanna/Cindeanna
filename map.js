var map = L.map('map', {
    zoomControl: false
}).setView([29.8884, -97.9384], 14);
L.control.zoom({
  position: 'topright'
}).addTo(map);
 var mapLink = '<a href="https://www.openstreetmap.org">OpenStreetMap</a>';
 var osmLayer = L.tileLayer(
    'https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
    attribution: '&copy; ' + mapLink + ' Contributors',
    maxZoom: 18,
}).addTo(map);

// Search Control
var searchControl = L.Control.geocoder({
    placeholder: 'Search for a location...',
    defaultMarkGeocode: true,
    collapsed: false,
    geocoder: L.Control.Geocoder.nominatim()
});
var searchContainer = searchControl.onAdd(map);
document.getElementById("search-container")
    .appendChild(searchContainer);

// Layer groups
var waterwaysLayer = L.layerGroup().addTo(map);
var floodZonesLayer = L.layerGroup().addTo(map);
var roadsLayer = L.layerGroup().addTo(map);
var addressesLayer = L.layerGroup().addTo(map);
var floodAddressesLayer = L.layerGroup().addTo(map);

//Geolocation shi
let locationMarker;
let watchId = null;
const locateBtn = document.getElementById("locateBtn");
const locationStatus = document.getElementById("locationStatus");

//User granting or denying access to location part
locateBtn.addEventListener("click", function () {
  if(!navigator.geolocation) {
  locationStatus.textContent =
    "Geolocation is not supported by your browser.";
  return;
}
if (watchId !== null) {
  navigator.geolocation.clearWatch(WatchId);
  watchId = null;
  locateBtn.textContent = "Track My Location";
  locationStatus.textContent = "Location tracking stopped.";
  return;
}
locationStatus.textContent = "Finding your location...";
watchId = navigator.geolocation.watchPosition(
  showPosition,
  showError,
  {
    enableHighAccuracy: true,
    maximumAge: 0,
    timeout: 15000
  }
);
  locateBtn.textContent = "Stop Tracking";
});
// how user location will be displayed (the lil circle)
function showPosition(position) {
  const latitude = position.coords.latitude;
  const longitude = position.coords.longitude;
  const userLocation = [latitude, longitude];
  if (!locationMarker) {
    locationMarker = L.circleMarker(userLocation, {
      radius: 8,
      color: "white",
      weight: 2,
      fillColor: "blue",
      fillOpacity: 1
    }).addTo(map);
  } else {
      locationMarker.setLatLng(userLocation);
  }
  map.setView(userLocation, 15);
  locationStatus.textContent =
    "Location tracking is active.";
  console.log("Latitude:", latitude);
  console.log("Longitude:", longitude);
  checkFloodZone(latitude, longitude);
}
// location errors
function showError(error) {
  switch (error.code) {
    case 1:
      locationStatus.textContent =
        "location unavailable.";
      break;
    case 3:
      locationStatus.textContent =
        "Location request timed out.";
      break;
    default:
      locationStatus.textContent =
        "An unknown error occurred.";
  }
  if (watchId !== null) {
    navigator.geolocation.clearWatch(WatchId);
    watchId = null;
  }
  locateBtn.textContent = "Track My Location";
}

//geolocation buufer
function checkFloodZone(latitude, longitude) {
    if (!floodZoneData) {
        document.getElementById("result").textContent =
            "Flood zone data is still loading.";
        return;
    }
    // Create a point from user's location
    var userPoint = turf.point([longitude, latitude]);
    // Create a 500-foot buffer
    var locationBuffer = turf.buffer(userPoint, 500, {
        units: 'feet'
    });
    // Remove previous buffer and highlighted zones
    locationBufferLayer.clearLayers();
    nearbyFloodZonesLayer.clearLayers();
    // Display buffer on map
    L.geoJSON(locationBuffer, {
        style: {
            color: "#2563eb",
            weight: 2,
            fillColor: "#60a5fa",
            fillOpacity: 0.25
        }
    }).addTo(locationBufferLayer);

    // Find flood zones intersecting the buffer
    var nearbyZones = [];
    floodZoneData.features.forEach(function(zone) {
        if (turf.booleanIntersects(locationBuffer, zone)) {
            nearbyZones.push(zone);
            L.geoJSON(zone, {
                style: {
                    color: "#dc2626",
                    weight: 3,
                    fillColor: "#ef4444",
                    fillOpacity: 0.5
                }
            }).addTo(nearbyFloodZonesLayer);
        }
    });
    // Display results
    if (nearbyZones.length > 0) {
        document.getElementById("result").textContent =
            nearbyZones.length +
            " FEMA flood zone(s) found within 500 feet of your location.";
    } else {
        document.getElementById("result").textContent =
            "No FEMA flood zones found within 500 feet of your location.";
    }
    console.log("Nearby flood zones:", nearbyZones);
}

//San Mo Waterways
fetch("waterways.geojson")
  .then(response => response.json())
  .then(data => {
    L.geoJSON(data, {
      style: {
        color: "#0077b6",
        weight: 3,
        opacity: 0.9
      }
    }).addTo(waterwaysLayer);
  })
  .catch(error => {
    console.error("Error loading waterways:", error);
  });

//FEMA Flood Hazard Zones
let floodZoneData = null;
fetch("floodzones.geojson")
  .then(response => response.json())
  .then(data => {
    floodZoneData = data;
    console.log("Flood zones loaded:", floodZoneData.features.length);
    L.geoJSON(data, {
      style: function(feature) {
        const zone = feature.properties.FLD_ZONE;
        const subtype = feature.properties.ZONE_SUBTY
        let color = "#9ca3af";
        let opacity = 0.25;

        if (subtype === "FLOODWAY" ||
            subtype === "ADMINISTRATIVE FLOODWAY") {
              color = "#991b1b";
        } else if (["A", "AE", "AO"].includes(zone)) {
          color = "#ef4444";
        } else if (subtype === "0.2 PCT ANNUAL CHANCE FLOOD HAZARD"){
          color = "#eab308";
        } else if (subtype === "AREA OF MINIMAL FLOOD HAZARD") {
          opacity = 0;
        }
        return {
          color: color,
          weight: 1,
          opacity: opacity === 0 ? 0 : 0.8,
          fillColor: color,
          fillOpacity: opacity
        };
      }
    }).addTo(floodZonesLayer);
  })
  .catch(error => {
    console.error("Error loading flood zones:", error);
  });

//addresses
  fetch('addresses.geojson')
      .then(response => response.json())
      .then(data => {
          addressData = data;
          L.geoJSON(addressData, {
              pointToLayer: function(feature, latlng) {
                  return L.circleMarker(latlng, {
                      radius: 4,
                      color: '#2563eb',
                      fillColor: '#60a5fa',
                      fillOpacity: 0.8
                  });
              }
          }).addTo(addressesLayer);
          checkAddressesInFloodZones();
      })
      .catch(error => {
          console.error('Error loading address data:', error);
      });

//addressspatialanalysis
      function checkAddressesInFloodZones() {
          if (!addressData || !floodZoneData) {
              console.log('Address or flood zone data is still loading.');
              return;
          }
          // Clear previous results
          floodAddressesLayer.clearLayers();
          var addressesInFloodZones = [];
          // Loop through every address point
          addressData.features.forEach(function(address) {
              // Check the address against every FEMA flood zone
              floodZoneData.features.forEach(function(zone) {
                  if (turf.booleanPointInPolygon(address, zone)) {
                      addressesInFloodZones.push({
                          address: address,
                          floodZone: zone.properties.FLD_ZONE
                      });
                  }
              });
          });

          // Display addresses found inside flood zones
          addressesInFloodZones.forEach(function(result) {
              var address = result.address;
              var floodZone = result.floodZone;
              L.circleMarker(
                  [
                      address.geometry.coordinates[1],
                      address.geometry.coordinates[0]
                  ],
                  {
                      radius: 7,
                      color: '#991b1b',
                      fillColor: '#ef4444',
                      fillOpacity: 1
                  }
              )
              .bindPopup(
                  '<b>Address:</b> ' +
                  (address.properties.ADDRESS || 'Address unavailable') +
                  '<br><b>Flood Zone:</b> ' + floodZone
              )
              .addTo(floodAddressesLayer);

          });
          console.log(
              'Addresses inside FEMA flood zones:',
              addressesInFloodZones.length
          );
      }

// San Marcos Roads
let roadsData = null;
  fetch("Roads.geojson")
    .then(response => {
      if (!response.ok) {
      throw new Error("Could not load Roads.geojson");
    }
    return response.json();
  })
  .then(data => {
    roadsData = data;
    console.log("Roads loaded:", roadsData.features.length);
    L.geoJSON(data, {
      style: function(feature) {
        return {
          color: "#666666",
          weight: 2,
          opacity: 0.7
        };
      },
      onEachFeature: function(feature, layer) {
        var roadName = feature.properties.FULLSTREET || "Unnamed Road";
        layer.bindPopup("<b>Road:</b> " + roadName);
      }
    }).addTo(roadsLayer);
    console.log("Roads successfully loaded:", roadsData);
  })
  .catch(error => {
    console.error("Error loading roads:", error);
  });

// Roads intersecting flood zones
function calculateFloodZoneRoads() {
  if (!roadsData || !floodZoneData) {
      document.getElementById("result").innerHTML =
          "Road or flood zone data is still loading.";
      return;
  }
  document.getElementById("result").innerHTML =
      "Calculating road intersections...";
  let intersectingRoads = [];
  let roadIndex = 0;
  const batchSize = 10;
  const roadBoxes = roadsData.features.map(road =>
      turf.bbox(road)
  );
  const floodBoxes = floodZoneData.features.map(zone =>
      turf.bbox(zone)
  );
  function boxesOverlap(a, b) {
      return !(
          a[2] < b[0] ||
          a[0] > b[2] ||
          a[3] < b[1] ||
          a[1] > b[3]
      );
  }
  function processBatch() {
      const end = Math.min(
          roadIndex + batchSize,
          roadsData.features.length
      );
      for (; roadIndex < end; roadIndex++) {
          const road = roadsData.features[roadIndex];
          floodZoneData.features.forEach(function(zone, i) {
              if (boxesOverlap(roadBoxes[roadIndex], floodBoxes[i])) {
                  if (turf.booleanIntersects(road, zone)) {
                      intersectingRoads.push({
                          road: road.properties.FULLSTREET || "Unnamed Road",
                          floodZone: zone.properties.FLD_ZONE || "Unknown"
                      });
                  }
              }
          });
      }
      if (roadIndex < roadsData.features.length) {
          setTimeout(processBatch, 0);
      } else {
          document.getElementById("result").innerHTML =
              "Road segments intersecting flood zones: " +
              intersectingRoads.length;
          console.log("Intersecting roads:", intersectingRoads);
      }
  }
  processBatch();
  }
  document.getElementById("floodRoadsBtn").addEventListener("click", function() {
    calculateFloodZoneRoads();
  });

// Map Layers Control
var baseMaps = {
    "OpenStreetMap": osmLayer
};
var overlayMaps = {
    "Waterways": waterwaysLayer,
    "FEMA Flood Zones": floodZonesLayer,
    "Roads": roadsLayer,
    "All Addresses": addressesLayer,
    "Addresses in Flood Zones": floodAddressesLayer
};
L.control.layers(baseMaps, overlayMaps, {
    collapsed: true
}).addTo(map);

//Legend
  var legend = L.control({
    position: 'bottomright'
  });
  legend.onAdd = function (map) {
    var div = L.DomUtil.create('div', 'info legend');
    div.innerHTML = `
      <h4> Flood Hazard Legend</h4>
      <div>
          <i style="background: #991b1b"></i>
          Floodway
      </div>
      <div>
          <i style="background: #ef4444"></i>
          High Risk
      </div>
      <div>
          <i style="background: #eab308"></i>
          Moderate Risk
      </div>
      <div>
          <i style="background: #9ca3af"></i>
          Other Flood Hazard Areas
      </div>
  `;
  return div;
};
legend.addTo(map);
