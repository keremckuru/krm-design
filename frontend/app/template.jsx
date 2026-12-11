'use client';

import { motion } from 'framer-motion';
import {useMotionRunning} from '@/components/motion-preferences';

export default function Template({ children }) {
    const running=useMotionRunning(),portal=typeof document!=='undefined'&&document.documentElement.dataset.projectTransition==='on',animatePage=running&&!portal;
    return (
        <motion.div
            data-page-transition
            initial={animatePage?{opacity:0,y:15}:false}
            animate={{ opacity: 1, y: 0 }}
            transition={{ ease: 'easeInOut', duration: animatePage?0.5:0 }}
        >
            {children}
        </motion.div>
    );
}
