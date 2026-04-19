import React, { useContext } from 'react'
import { UserContext } from '../../contexts/UserContext'
import Navbar from './Navbar';

const DashboardLayout = ({ children }) => {
  const { user } = useContext(UserContext)
  return (
    <div className="relative min-h-screen bg-[#FFFEF8]">
      <div
        className="pointer-events-none absolute inset-0 min-h-full overflow-hidden"
        aria-hidden="true"
      >
        <div className="absolute -top-28 -right-20 h-[min(100vw,28rem)] w-[min(100vw,28rem)] rounded-full bg-gradient-to-br from-amber-300/35 via-orange-200/20 to-transparent blur-3xl" />
        <div className="absolute top-[18%] -left-36 h-[22rem] w-[22rem] rounded-full bg-gradient-to-tr from-amber-200/30 via-[#e99a4b]/12 to-transparent blur-3xl" />
        <div className="absolute bottom-0 left-[15%] h-[18rem] w-[min(90vw,36rem)] rounded-full bg-orange-100/40 blur-3xl" />
        <div className="absolute bottom-16 right-[8%] h-52 w-52 rounded-full bg-amber-100/35 blur-2xl" />
        <div
          className="absolute inset-0 opacity-[0.4]"
          style={{
            backgroundImage:
              'radial-gradient(circle at 1px 1px, rgb(217 119 6 / 0.09) 1px, transparent 0)',
            backgroundSize: '28px 28px',
          }}
        />
        <div className="absolute inset-0 bg-gradient-to-b from-white/40 via-transparent to-amber-50/30" />
      </div>
      <div className="relative z-10">
        <Navbar />
        {user && <div>{children}</div>}
      </div>
    </div>
  )
}

export default DashboardLayout
