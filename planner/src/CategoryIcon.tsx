import {Tea,Morning,WorkBag} from './PlannerIcons'
import {BookOpen,Ellipsis} from 'lucide-react'
import type {Category} from './model'

function RunIcon() {
  return <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
    <circle cx="16.1" cy="3.8" r="2.4" fill="currentColor"/>
    <path d="m5.1 10.1 3.1-3.3h5.4l3.4 5h4.8m-9.5-4.6-3.4 6.4-2.7 4.1H2m7.8-4.6 5.2 3.7-1.9 5" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"/>
  </svg>
}

export function CategoryIcon({category,title=''}:{category:Category;title?:string}) {
  const dawn=category==='运动'&&/拉伸|晨练|早起|瑜伽/.test(title)
  const Icon=dawn?Morning:({'学习':BookOpen,'工作':WorkBag,'运动':RunIcon,'生活':Tea,'其他':Ellipsis})[category]
  return <span aria-hidden="true" className="category-tile" data-c={dawn?'清晨':category}><Icon strokeWidth={1.85}/></span>
}
