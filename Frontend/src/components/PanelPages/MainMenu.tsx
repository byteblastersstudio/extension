import { useDispatch } from 'react-redux';
import { setScreen } from '../../store/screenSlice';
import { ArrowRight } from 'lucide-react';

export default function MainMenu() {
    const dispatch = useDispatch();

    return (
        <div className='w-full h-[75%] flex flex-col items-center justify-center gap-2'>
            <div className="flex items-center justify-center mb-3 mt-5">
                <h1 className="text-2xl font-bold text-gray-800">welcome</h1>
                <span className="ml-2 text-2xl">👋</span>
            </div>
            <div className="flex flex-col items-center justify-center gap-4">
                <button
                    className="text-white bg-[#1A80E5] px-2 py-2 rounded-4xl w-[14rem] cursor-pointer hover:w-[15rem] border-2 border-white flex items-center justify-center gap-2 transition-all duration-300 ease-in-out"
                    onClick={() => { dispatch(setScreen(1)) }}
                >
                    Active incidents
                    <ArrowRight size={20} />
                </button>
               
                <button className='text-white bg-[#1A80E5] px-2 py-2 rounded-4xl w-[14rem] cursor-pointer hover:w-[15rem] border-2 border-white flex items-center justify-center gap-2 transition-all duration-300 ease-in-out'>
                    RCA
                    <ArrowRight size={20} />
                </button>
            </div>
        </div>
    )
}