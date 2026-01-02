import React, { useState } from 'react';

const NewsletterSubscription = () => {
  const [email, setEmail] = useState('');
  const [message, setMessage] = useState('');
  const [isError, setIsError] = useState(false);

  const handleSubmit = async (event) => {
    event.preventDefault();
    setMessage(''); // Clear any previous messages

    // Send email to the /subscribe route
    try {
      const response = await fetch('/subscribe', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ email }),
      });

      // Handle different response statuses
      if (response.status === 201) {
        setEmail(''); // Clear the input on success
        setMessage('Subscription successful! Confirmation email sent.');
        setIsError(false);

      } else if (response.status === 400) {
        const data = await response.json();
        setMessage(data.message); // Show message if email already exists
        setIsError(true);

      } else {
        setMessage('Subscription failed. Please try again.');
        setIsError(true);
      }
    } catch (error) {
      console.error('Error:', error);
      setMessage('An error occurred. Please try again later.');
      setIsError(true);
    }
  };

  return (
    <div className="mt-10 xl:mt-0">
      <h3 className="text-sm font-semibold leading-6 text-white">Subscribe to our newsletter</h3>
      <p className="mt-2 text-sm leading-6 text-gray-300">
        The latest news, articles, and resources, sent to your inbox weekly.
      </p>
      <form onSubmit={handleSubmit} className="mt-6 sm:flex sm:max-w-md">
        <label htmlFor="email-address" className="sr-only">
          Email address
        </label>
        <input
          id="email-address"
          name="email-address"
          type="email"
          required
          placeholder="Enter your email"
          autoComplete="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          className="w-full min-w-0 appearance-none rounded-md border-0 bg-white/5 px-3 py-1.5 text-base text-white shadow-sm ring-1 ring-inset ring-white/10 placeholder:text-gray-500 focus:ring-2 focus:ring-inset focus:ring-indigo-500 sm:w-64 sm:text-sm sm:leading-6 xl:w-full"
        />
        <div className="mt-4 sm:ml-4 sm:mt-0 sm:flex-shrink-0">
          <button
            type="submit"
            className="flex w-full items-center justify-center rounded-md bg-indigo-500 px-3 py-2 text-sm font-semibold text-white shadow-sm hover:bg-indigo-400 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-500"
          >
            Subscribe
          </button>
        </div>
      </form>
      
      {/* Display messages below the form */}
      {message && (
        <p className={`mt-2 text-sm ${isError ? 'text-red-500' : 'text-green-500'}`}>
          {message}
        </p>
      )}
    </div>
  );
};

export default NewsletterSubscription;
