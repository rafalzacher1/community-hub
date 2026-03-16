// utils/api.js
export const fetchWithToken = async (url, options = {}) => {
  const token = localStorage.getItem('token'); // Retrieve the token from localStorage

  const headers = {
    'Content-Type': 'application/json',
    'Authorization': `Bearer ${token}`, // Include the token in the Authorization header
    ...options.headers, // Allow for additional headers
  };

  const response = await fetch(url, { ...options, headers });

  if (response.ok) {
    return response.json(); // Return the JSON response if successful
  } else {
    const errorData = await response.json();
    throw new Error(errorData.message || 'An error occurred');
  }
};
