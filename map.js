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
var addressesInFloodZonesLayer = L.layerGroup().addTo(map);
};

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
  navigator.geolocation.clearWatch(watchId);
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
    navigator.geolocation.clearWatch(watchId);
    watchId = null;
  }
  locateBtn.textContent = "Track My Location";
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
        checkAddressesInFloodZones();
  })
  .catch(error => {
    console.error("Error loading flood zones:", error);
  });

// CHECK IF USER IS INSIDE A FLOOD ZONE

function checkFloodZone(latitude, longitude) {

    // Make sure flood data has loaded
    if (!floodZoneData || !floodZoneData.features) {
        locationStatus.textContent =
            "Flood zone data is still loading. Try again shortly.";
        return;
    }

    // Convert user's location into a Turf point
    var userPoint = turf.point([longitude, latitude]);

    // Find a flood-zone polygon containing the user
    var matchingZone = floodZoneData.features.find(function(feature) {

        if (!feature.geometry) return false;

        if (
            feature.geometry.type !== "Polygon" &&
            feature.geometry.type !== "MultiPolygon"
        ) {
            return false;
        }

        return turf.booleanPointInPolygon(userPoint, feature);
    });

    // Display the result
    if (matchingZone) {

        var zone = matchingZone.properties.FLD_ZONE || "Unknown";

        locationStatus.textContent =
            "WARNING: You are inside a mapped flood zone! FEMA Zone: " + zone;

        locationMarker.bindPopup(
            "<b>Flood Zone Warning!</b><br>" +
            "You are inside a mapped flood zone.<br>" +
            "FEMA Zone: " + zone
        );

    } else {

        locationStatus.textContent =
            "You are outside the mapped FEMA flood zones.";

        locationMarker.bindPopup(
            "<b>No mapped flood zone detected.</b><br>" +
            "This does not mean the location is free from flood risk."
        );
    }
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

  // Living Addresses
  let addressesData = null;
  fetch("living_addresses.geojson")
    .then(response => {
      if (!response.ok) {
        throw new Error("Could not load living_addresses.geojson");
      }
      return response.json();
    })
    .then(data => {
      addressesData = data;
      console.log("Addresses loaded:", addressesData.features.length);
      L.geoJSON(data, {
        pointToLayer: function(feature, latlng) {
          return L.circleMarker(latlng, {
            radius: 5,
            color: "#ffffff",
            weight: 1,
            fillColor: "#16a34a",
            fillOpacity: 0.9
          });
        },
        onEachFeature: function(feature, layer) {
          var address = feature.properties.ADDRESS || "Unknown Address";
          layer.bindPopup(
            "<b>Address:</b> " + address
          );
        }
      }).addTo(addressesLayer);
      checkAddressesInFloodZones();
    })
    .catch(error => {
      console.error("Error loading addresses:", error);
    });

//addresses in floodzone
function checkAddressesInFloodZones() {
    if (!addressesData || !floodZoneData) {
        console.log("Waiting for address and flood zone data...");
        return;
    }
    addressesInFloodZonesLayer.clearLayers();
    let addressesInFloodZones = [];
    addressesData.features.forEach(function(address) {
        let matchingZone = floodZoneData.features.find(function(zone) {
            if (!zone.geometry) return false;
            if (
                zone.geometry.type !== "Polygon" &&
                zone.geometry.type !== "MultiPolygon"
            ) {
                return false;
            }
            return turf.booleanPointInPolygon(address, zone);
        });
        if (matchingZone) {
            let resultFeature = {
                type: "Feature",
                geometry: address.geometry,
                properties: {
                    ...address.properties,
                    FLD_ZONE: matchingZone.properties.FLD_ZONE,
                    ZONE_SUBTY: matchingZone.properties.ZONE_SUBTY
                }
            };

            addressesInFloodZones.push(resultFeature);
        }
    });
    L.geoJSON({
        type: "FeatureCollection",
        features: addressesInFloodZones
    }, {
        pointToLayer: function(feature, latlng) {

            return L.circleMarker(latlng, {
                radius: 7,
                color: "#ffffff",
                weight: 2,
                fillColor: "#ff0000",
                fillOpacity: 1
            });
        },
        onEachFeature: function(feature, layer) {
            layer.bindPopup(
                "<b>Address:</b> " +
                (feature.properties.ADDRESS || "Unknown") +
                "<br><b>FEMA Flood Zone:</b> " +
                (feature.properties.FLD_ZONE || "Unknown") +
                "<br><b>Flood Hazard:</b> " +
                (feature.properties.ZONE_SUBTY || "Unknown")
            );
        }
    }).addTo(addressesInFloodZonesLayer);
    console.log(
        "Total addresses inside flood zones:",
        addressesInFloodZones.length
    );
    console.log("Addresses in flood zones:", addressesInFloodZones);
}

// Map Layers Control
var baseMaps = {
    "OpenStreetMap": osmLayer
};
var overlayMaps = {
    "Waterways": waterwaysLayer,
    "FEMA Flood Zones": floodZonesLayer,
    "Roads": roadsLayer,
    "Address": addressesLayer
    "Addresses Inside Flood Zones": addressesInFloodZonesLayer
};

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
