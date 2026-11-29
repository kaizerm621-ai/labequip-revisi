export default function Table({heads,children}){
  return(
    <div className="bg-white rounded-card border border-line/70 shadow-soft overflow-x-auto">
      <table className="w-full min-w-[820px] text-left text-sm">
        <thead>
          <tr className="border-b border-line/60 bg-panel/30">
            {heads.map(h=>(
              <th key={h} className="px-5 py-4 text-xs font-bold tracking-wider text-plum-500 uppercase">
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-line/40 align-top">
          {children}
        </tbody>
      </table>
    </div>
  )
}

export const Td=({children,className=''})=>(
  <td className={'px-5 py-4 text-plum-800 transition-colors '+className}>
    {children}
  </td>
)

export const Who=({a,b})=>(
  <>
    <p className="font-bold text-plum-900 leading-snug">{a}</p>
    <p className="text-xs text-plum-500 mt-0.5 font-medium">{b}</p>
  </>
)
