declare function solve(points:number[][],fleet:number,capacity:number,method:string,seed?:number,rounds?:number,roads?:{km:number[][],minutes:number[][]}):{routes:number[][],km:number,missed:number[],order:number[]}
export = solve

