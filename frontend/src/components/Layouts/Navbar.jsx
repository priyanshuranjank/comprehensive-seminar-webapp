import React from 'react'
import ProfileInfoCard from '../Cards/ProfileInfoCard'
import { Link, useNavigate } from 'react-router-dom'

const Navbar = () => {
  const navigate = useNavigate();

  return (
    <div className='h-16 bg-white border border-b border-gray-200/50 backdrop-blur-[2px] py-2.5 px-4 md:px-0 sticky top-0 z-30' >
      <div className="container mx-auto flex items-center justify-between gap-5">
        <Link to="/dashboard">
        <h2 className="text-lg md:text-xl font-bold text-black leading-5">
          LastMomentPrep AI
        </h2>
        </Link>
        <div className="flex items-center gap-4">
          <button 
            onClick={() => navigate('/mock-interview')}
            className="bg-gradient-to-r from-[#FF9324] to-[#e99a4b] text-sm font-semibold text-white px-6 py-2 rounded-full hover:bg-black hover:text-white transition-colors cursor-pointer shadow-sm hover:shadow-md"
          >
            Take Mock Interview
          </button>
          <button
            onClick={() => navigate('/mock-interview/history')}
            className="text-sm font-semibold text-amber-700 px-5 py-2 rounded-full border border-amber-200 bg-amber-50 hover:bg-amber-100 transition-colors cursor-pointer"
          >
            History
          </button>
          <ProfileInfoCard />
        </div>
      </div>
    </div>
  )
}

export default Navbar
