async function getSettings() {
  return new Promise(resolve => {
    chrome.storage.sync.get(['API_KEY', 'ORIGIN'], (data) => {
      resolve({
        API_KEY: data.API_KEY || '',
        ORIGIN: data.ORIGIN || 'Lyon, France'
      });
    });
  });
}

function formatDuration(seconds) {
  if (seconds == null || isNaN(seconds)) return 'N/A';

  const days = Math.floor(seconds / 86400);
  const hours = Math.floor((seconds % 86400) / 3600);
  const minutes = Math.round((seconds % 3600) / 60);

  if (days > 0) {
    return `${days}d ${hours}h ${minutes}min`;
  } else if (hours > 0) {
    return `${hours}h ${minutes}min`;
  } else {
    return `${minutes}min`;
  }
}

async function geocodeAddress(address, apiKey) {
  const url = `https://api.openrouteservice.org/geocode/search?api_key=${apiKey}&text=${encodeURIComponent(address)}&size=1`;

  const response = await fetch(url, {
    headers: {
      'Accept': 'application/json',
    },
  });

  const data = await response.json();
  return data.features?.[0]?.geometry?.coordinates;
  // Safely drills into nested properties—if any step is undefined, you get undefined instead of a crash.
}

async function getTravelTime(originCoords, destCoords, profile, apiKey) {
  const url = `https://api.openrouteservice.org/v2/matrix/${profile}`;
  const body = {
    locations: [originCoords, destCoords],
    metrics: ['distance', 'duration'],
    units: 'km'
  };

  const response = await fetch(url, {
    method: 'POST',
    headers: {
      'Accept': 'application/json',
      'Content-Type': 'application/json',
      'Authorization': apiKey,
    },
    body: JSON.stringify(body),
  });

  const data = await response.json();

  const durationSec = data.durations?.[0]?.[1];
  const distanceKm = data.distances?.[0]?.[1];

  if (durationSec == null || distanceKm == null) throw new Error('Travel time could not be calculated');

  return {
    profile,
    duration: formatDuration(durationSec),
    distance: distanceKm.toFixed(2) + ' km'
    // toFixed(1) to show one decimal place
  };
}

chrome.runtime.onInstalled.addListener(() => {
  chrome.contextMenus.create({
    id: 'travelTimeOSM',
    title: 'Travel time to origin (OSM)',
    contexts: ['selection']
  });
});
//onInstalled fires once when the extension is first loaded or updated.
//contexts: ['selection'] means “only show this menu when the user has selected text.”

chrome.contextMenus.onClicked.addListener(async (info) => {
  if (info.menuItemId !== 'travelTimeOSM') return;

  const destinationText = (info.selectionText || '').trim();
  if (!destinationText) return;
  // If no text is selected, do nothing.

  try {
    const { API_KEY, ORIGIN } = await getSettings();

    const [originCoords, destCoords] = await Promise.all([
      geocodeAddress(ORIGIN, API_KEY),
      geocodeAddress(destinationText, API_KEY)
    ]);

    const modeNames = {
      'driving-car': 'Car (Driving)',
      'cycling-electric': 'Electric Bike',
      'foot-walking': 'Walking'
    };
    const modes = ['driving-car', 'cycling-electric', 'foot-walking'];

    const results = await Promise.all(
      modes.map(mode => getTravelTime(originCoords, destCoords, mode, API_KEY))
    );
    // Using Promise.all to run all travel time calculations in parallel
    // This is more efficient than awaiting each one sequentially.
    // Build the new summary block


    const newSummaryBlock = 
      `Trip from ${ORIGIN} to ${destinationText}\n` +
      results.map(r => `${modeNames[r.profile]}: ${r.distance}, ${r.duration}`).join('\n') +
      `\n-------------------------------------------------------\n`;
    // Create a new summary block with the destination and results
    // .map() to transform each result into a formatted string
    // .join('\n') to combine them into a single string with line breaks

//results.map(r => `${modeNames[r.profile]}: ${r.distance}, ${r.duration}`)
//loops over each object in the results array
//for each item r, builds a string using values from r



    // Fetch existing stored summaries (if any)
    chrome.storage.local.get(['lastTravelResults'], (data) => {
      const existingSummaries = data.lastTravelResults || ''; // default to empty string
      const updatedSummaries = existingSummaries + newSummaryBlock;

      // Save the updated (appended) summaries
      chrome.storage.local.set({ lastTravelResults: updatedSummaries });
    });

    const notificationMessage =
    results.map(r =>
      `${modeNames[r.profile]}: ${r.duration}`
    ).join('\n');
    /*
    chrome.notifications.create({
      type: 'basic',
      iconUrl: 'icon128.png',
      title: `Travel Time to ${destinationText}`,
      message: notificationMessage
    });
    */

    chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
  if (!tabs || tabs.length === 0 || !tabs[0].id) {
    console.warn('No valid tab to inject into.');
    return;
  }

  const tabId = tabs[0].id;

chrome.scripting.executeScript({
  target: { tabId },
  files: ['toast.js']
}, () => {
  if (chrome.runtime.lastError) {
    console.warn('Toast injection failed:', chrome.runtime.lastError.message);
  } else {
    chrome.scripting.executeScript({
      target: { tabId },
      func: (msg) => {
        showExtensionToast(msg);
      },
      args: [notificationMessage]
    });
  }
});

});



  } catch (err) {
    chrome.notifications.create({
      type: 'basic',
      iconUrl: 'icon128.png',
      title: 'Travel Time Error',
      message: err.message
    });
    console.error(err);
  }
});
