// link to the popup HTML ids
const apiKeyInput = document.getElementById('apiKey');
const originInput = document.getElementById('origin');
const resultsDiv = document.getElementById('results');
const saveBtn = document.getElementById('saveBtn');
const clearBtn = document.getElementById('clearBtn'); // NEW

// Load saved API key and origin
chrome.storage.sync.get(['API_KEY', 'ORIGIN'], (data) => {
  apiKeyInput.value = data.API_KEY || '';
  originInput.value = data.ORIGIN || '';
});
// function that takes a function as an argument to run later = callback
// runs when the data is retrieved from storage
// https://account.heigit.org/manage/profile

// Load travel results
chrome.storage.local.get(['lastTravelResults'], (data) => {
  resultsDiv.textContent = data.lastTravelResults || 'No recent request.';
});
// .textContent to treat results as plain text (vs .innerHTML which could execute scripts)
// sync for small data sync to the chrome profile
// local for larger data like travel results that dont need to sync across devices

// Save settings
saveBtn.addEventListener('click', () => {
  chrome.storage.sync.set({
    API_KEY: apiKeyInput.value.trim(),
    ORIGIN: originInput.value.trim()
  }, () => {
    alert('Settings saved!');
  });
});

// .value = text of the input field
// .trim() to remove any leading/trailing whitespace
// Clear travel results
clearBtn.addEventListener('click', () => {
  chrome.storage.local.remove('lastTravelResults', () => {
    resultsDiv.textContent = 'No recent request.';
    showToast('Results cleared.');
  });
});

// Use current geolocation as origin
useLocationBtn.addEventListener('click', () => {
  const apiKey = apiKeyInput.value.trim();

  if (!apiKey) {
    showToast('Enter your API key first.', '#e94e4e');
    return;
  }

  if (!navigator.geolocation) {
    showToast('Geolocation not supported.', '#e94e4e');
    return;
  }

  navigator.geolocation.getCurrentPosition(async (position) => {
    const { latitude, longitude } = position.coords;

    try {
      const url = `https://api.openrouteservice.org/geocode/reverse?api_key=${apiKey}&point.lat=${latitude}&point.lon=${longitude}&size=1`;
      const response = await fetch(url);
      const data = await response.json();

      const place = data.features?.[0]?.properties?.label;
      if (place) {
        originInput.value = place;

        // Save the new origin to storage
        chrome.storage.sync.set({ ORIGIN: place }, () => {
          showToast('Origin set and saved from current location. ✅');
        });
      } else {
        showToast('Could not determine address.', '#e94e4e');
      }
    } catch (err) {
      console.error(err);
      showToast('Failed to fetch address.', '#e94e4e');
    }

  }, (err) => {
    console.warn(err);
    showToast('Geolocation denied.', '#e94e4e');
  });
});

// Toast message function
function showToast(message, bgColor = '#4caf50') {
  const toast = document.createElement('div');
  toast.textContent = message;
  toast.style.position = 'fixed';
  toast.style.bottom = '20px';
  toast.style.left = '50%';
  toast.style.transform = 'translateX(-50%)';
  toast.style.background = bgColor;
  toast.style.color = 'white';
  toast.style.padding = '10px 20px';
  toast.style.borderRadius = '8px';
  toast.style.boxShadow = '0 2px 6px rgba(0,0,0,0.3)';
  toast.style.fontSize = '14px';
  toast.style.zIndex = '1000';
  toast.style.opacity = '0';
  toast.style.transition = 'opacity 0.3s ease';

  document.body.appendChild(toast);

  // Trigger fade-in
  requestAnimationFrame(() => {
    toast.style.opacity = '1';
  });

  // Fade out after 2.5 seconds
  setTimeout(() => {
    toast.style.opacity = '0';
    setTimeout(() => toast.remove(), 300);
  }, 2500);
}