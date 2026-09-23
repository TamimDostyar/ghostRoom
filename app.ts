import ArtificialIntelligence from './src/bot/ai'


function main(){
    const promtp = new ArtificialIntelligence();
    const data = promtp.runSystemModel();
    console.log(data);
}


main()
