import React, { Suspense, lazy } from 'react';
import { createRoot } from 'react-dom/client';
import './styles/tailwind.css';

const Header = lazy(() => import('./components/Header'));
const Footer = lazy(() => import('./components/Footer'));
const RegisterForm = lazy(() => import('./components/register/RegisterForm'));

const App = () => {
  return (
    <>
      <Suspense>
        <Header />
      </Suspense>

      <div className="bg-white mx-auto max-w-7xl px-4 pt-24 sm:px-6 sm:pt-32 lg:px-8">
        <div className="mx-auto max-w-6xl">
          <h1 className="flex items-center justify-center text-1x1 font-semibold text-gray-900 pb-8 ">
            UKSEDS Registration - join us today!
          </h1>

          <p className="pb-4">
            UKSEDS Membership is free, and open to all. There are three types of UKSEDS Memberships: <b>Members</b>, <b>Branches</b>, and <b>Alumni</b>.
          </p>
          <p className="pb-4">
            itions, access o ur Community Hub and Discord Server, and volunteer with us. <b>UKSEDS members</b> are recognised by firms, academia, and government alike as being the best and most motivated students in our field. If you’re considering a career in the space sector, then being a part of UKSEDS can help give you access to valuable contacts and opportunities. All <b>UK students and recent graduates (3 years post-graduation) are eligible to apply</b>. You'll also be automatically signed up to Ecliptic, our newsletter (only one email a month, and you can unsubscribe at any time!)            As a member, you can get involved in our projects and compet
          </p>
          <p className="pb-4">
            Furthermore, UKSEDS has dozens of branches all over the country. They’re ordinary university societies run by students who love space. Being a <b>UKSEDS Branch</b> gives you access to our Project Grants, a ton of resources, networking, and opportunities. Plus, our Regional Coordinators are always a click away to support the Branch and provide guidance.
          </p>
          <p className="pb-4">
            Alternatively, if your student days are behind you, but you'd still like to help us inspire and educate the next generation, then we'd love to hear from you. With the <b>UKSEDS Alumni & Friends</b> Membership, you can join our network of ex-UKSEDS members, gain access to events, become a mentor, and much more.
          </p>
          <p className="pb-4">
            If you want to join us, fill in the relevant sections of this form, and choose the appropriate type of Membership at the end. It's good to have you on board!
          </p>
        </div>
      </div>

      <Suspense>
        <RegisterForm />
      </Suspense>

      <Suspense>
        <Footer />
      </Suspense>
    </>
  );
};

const root = createRoot(document.getElementById('root'));
root.render(<App />);
